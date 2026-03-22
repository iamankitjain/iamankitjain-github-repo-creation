import os
import aws_cdk as cdk
import aws_cdk.aws_s3 as s3
import aws_cdk.aws_s3_deployment as s3deploy
import aws_cdk.aws_dynamodb as dynamodb
import aws_cdk.aws_iam as iam
import aws_cdk.aws_lambda as lambda_
import aws_cdk.aws_apigateway as apigw
import aws_cdk.aws_cloudfront as cloudfront
import aws_cdk.aws_cloudfront_origins as origins
import aws_cdk.aws_secretsmanager as secretsmanager
from constructs import Construct


class GithubRepoCreatorStack(cdk.Stack):
    def __init__(self, scope: Construct, construct_id: str, **kwargs) -> None:
        super().__init__(scope, construct_id, **kwargs)

        # ── DynamoDB ────────────────────────────────────────────────────────
        table = dynamodb.Table(
            self,
            "AccountsTable",
            table_name="github-repo-creator-accounts",
            partition_key=dynamodb.Attribute(
                name="alias", type=dynamodb.AttributeType.STRING
            ),
            billing_mode=dynamodb.BillingMode.PAY_PER_REQUEST,
            removal_policy=cdk.RemovalPolicy.RETAIN,
        )


        # ── API Key Secret ───────────────────────────────────────────────────
        api_key_secret = secretsmanager.Secret(
            self,
            "ApiKeySecret",
            secret_name="github-repo-creator/api-key",
            generate_secret_string=secretsmanager.SecretStringGenerator(
                exclude_punctuation=True,
                password_length=32,
            ),
            removal_policy=cdk.RemovalPolicy.RETAIN,
        )

        # ── Lambda ───────────────────────────────────────────────────────────
        backend_path = os.path.join(os.path.dirname(__file__), "..", "backend")

        api_lambda = lambda_.Function(
            self,
            "ApiLambda",
            function_name="github-repo-creator-api",
            runtime=lambda_.Runtime.PYTHON_3_12,
            handler="mangum_handler.handler",
            code=lambda_.Code.from_asset(
                backend_path,
                bundling=cdk.BundlingOptions(
                    image=lambda_.Runtime.PYTHON_3_12.bundling_image,
                    command=[
                        "bash",
                        "-c",
                        "pip install -r requirements.txt -t /asset-output --quiet "
                        "&& cp -r app mangum_handler.py /asset-output",
                    ],
                ),
            ),
            timeout=cdk.Duration.seconds(30),
            memory_size=256,
            environment={
                "DYNAMODB_TABLE": table.table_name,
                "LOG_LEVEL": "INFO",
                "API_KEY_SECRET_ARN": api_key_secret.secret_arn,
            },
        )

        table.grant_read_write_data(api_lambda)
        api_key_secret.grant_read(api_lambda)

        # Grant Lambda CRUD on secrets scoped to this app's prefix only
        api_lambda.add_to_role_policy(
            iam.PolicyStatement(
                actions=[
                    "secretsmanager:CreateSecret",
                    "secretsmanager:GetSecretValue",
                    "secretsmanager:DeleteSecret",
                ],
                resources=[
                    f"arn:aws:secretsmanager:{self.region}:{self.account}"
                    ":secret:github-repo-creator/accounts/*"
                ],
            )
        )

        # ── API Gateway (REST) ────────────────────────────────────────────────
        rest_api = apigw.LambdaRestApi(
            self,
            "RestApi",
            rest_api_name="github-repo-creator-api",
            handler=api_lambda,
            proxy=True,
            deploy_options=apigw.StageOptions(stage_name="prod"),
            default_cors_preflight_options=apigw.CorsOptions(
                allow_origins=apigw.Cors.ALL_ORIGINS,
                allow_methods=apigw.Cors.ALL_METHODS,
            ),
        )

        # ── S3 Bucket (frontend) ──────────────────────────────────────────────
        frontend_bucket = s3.Bucket(
            self,
            "FrontendBucket",
            block_public_access=s3.BlockPublicAccess.BLOCK_ALL,
            removal_policy=cdk.RemovalPolicy.DESTROY,
            auto_delete_objects=True,
        )

        # ── CloudFront ────────────────────────────────────────────────────────
        api_origin = origins.HttpOrigin(
            f"{rest_api.rest_api_id}.execute-api.{self.region}.amazonaws.com",
            origin_path="/prod",
            protocol_policy=cloudfront.OriginProtocolPolicy.HTTPS_ONLY,
            # CloudFront injects this header on every request to the origin.
            # Viewers cannot forge it — CloudFront strips viewer-sent x-api-key
            # before adding its own value. Lambda rejects requests missing it.
            custom_headers={
                "x-api-key": api_key_secret.secret_value.unsafe_unwrap(),
            },
        )

        s3_origin = origins.S3BucketOrigin.with_origin_access_control(frontend_bucket)

        # CloudFront Function: rewrites React Router paths to /index.html
        # Only applies to the default (S3) behavior — API paths are unaffected
        # since they match the /api/* behavior before this function runs.
        spa_function = cloudfront.Function(
            self,
            "SpaRoutingFunction",
            code=cloudfront.FunctionCode.from_inline(
                """
function handler(event) {
    var uri = event.request.uri;
    // Rewrite to index.html if not a file (has no extension) — lets React Router handle it
    if (!uri.includes('.')) {
        event.request.uri = '/index.html';
    }
    return event.request;
}
"""
            ),
        )

        distribution = cloudfront.Distribution(
            self,
            "Distribution",
            default_root_object="index.html",
            default_behavior=cloudfront.BehaviorOptions(
                origin=s3_origin,
                viewer_protocol_policy=cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
                cache_policy=cloudfront.CachePolicy.CACHING_OPTIMIZED,
                allowed_methods=cloudfront.AllowedMethods.ALLOW_GET_HEAD,
                function_associations=[
                    cloudfront.FunctionAssociation(
                        function=spa_function,
                        event_type=cloudfront.FunctionEventType.VIEWER_REQUEST,
                    )
                ],
            ),
            additional_behaviors={
                "/api/*": cloudfront.BehaviorOptions(
                    origin=api_origin,
                    viewer_protocol_policy=cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
                    cache_policy=cloudfront.CachePolicy.CACHING_DISABLED,
                    origin_request_policy=cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
                    allowed_methods=cloudfront.AllowedMethods.ALLOW_ALL,
                )
            },
        )

        # ── Frontend Build & Deploy ───────────────────────────────────────────
        frontend_path = os.path.join(os.path.dirname(__file__), "..", "frontend")

        s3deploy.BucketDeployment(
            self,
            "FrontendDeployment",
            sources=[
                s3deploy.Source.asset(
                    frontend_path,
                    bundling=cdk.BundlingOptions(
                        image=cdk.DockerImage.from_registry("node:20-alpine"),
                        command=[
                            "sh",
                            "-c",
                            "npm install && npm run build && cp -r dist/* /asset-output/",
                        ],
                        user="root",
                    ),
                )
            ],
            destination_bucket=frontend_bucket,
            distribution=distribution,
            distribution_paths=["/*"],
        )

        # ── Outputs ───────────────────────────────────────────────────────────
        cdk.CfnOutput(
            self,
            "CloudFrontURL",
            value=f"https://{distribution.distribution_domain_name}",
            description="CloudFront URL — attach your custom domain to this distribution",
        )


