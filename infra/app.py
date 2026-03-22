#!/usr/bin/env python3
import aws_cdk as cdk
from stack import GithubRepoCreatorStack

app = cdk.App()

GithubRepoCreatorStack(
    app,
    "GithubRepoCreatorStack",
    env=cdk.Environment(
        account=app.account,
        region=app.region,
    ),
)

app.synth()
