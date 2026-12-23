from fastapi import APIRouter
from app.api.v1 import (
    health,
    jobs,
    resumes,
    candidates,
    screenings,
    screening_alias,
    dashboard,
    history,
    settings,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(jobs.router)
api_router.include_router(resumes.router)
api_router.include_router(candidates.router)
api_router.include_router(screenings.router)
api_router.include_router(screening_alias.router)
api_router.include_router(dashboard.router)
api_router.include_router(history.router)
api_router.include_router(settings.router)
