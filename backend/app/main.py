import time
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import logger
from app.api.v1.router import api_router
from app.api.v1 import health, jobs, resumes, candidates, screening_alias

settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description=(
        "HireWise AI – Intelligent Candidate Screening and Recruitment Automation System. "
        "Supports PDF/DOCX resume extraction, structured candidate profiles, and LangGraph + Gemini screening."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=500)

register_exception_handlers(app)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - start) * 1000, 1)
    logger.info("%s %s -> %s (%.1f ms)", request.method, request.url.path, response.status_code, elapsed_ms)
    return response


# Primary versioned API (/api/v1/...)
app.include_router(api_router, prefix=settings.API_V1_PREFIX)

# Root-level /health and direct endpoint aliases for convenience
app.include_router(health.router)
app.include_router(jobs.router, include_in_schema=False)
app.include_router(resumes.router, include_in_schema=False)
app.include_router(candidates.router, include_in_schema=False)
app.include_router(screening_alias.router, include_in_schema=False)


@app.get("/", tags=["System"])
async def root():
    return {"message": "HireWise AI Backend is running", "docs": "/docs", "health": "/health"}
