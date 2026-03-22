from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.logger import get_logger
from app.routers import accounts, repos

logger = get_logger(__name__)

app = FastAPI(title="GitHub Repo Creator")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def verify_api_key(request: Request, call_next):
    from app.dependencies import get_api_key
    expected = get_api_key()
    if expected and request.headers.get("x-api-key") != expected:
        logger.warning("Rejected request missing valid x-api-key: %s %s", request.method, request.url.path)
        return JSONResponse({"detail": "Forbidden"}, status_code=403)
    return await call_next(request)

app.include_router(accounts.router, prefix="/api/accounts", tags=["accounts"])
app.include_router(repos.router, prefix="/api/repos", tags=["repos"])

logger.info("GitHub Repo Creator API started")
