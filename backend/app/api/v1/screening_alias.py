from fastapi import APIRouter, Depends, status
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.screening import ScreeningRunRequest
from app.api.v1.screenings import get_screening, run_single_screening

router = APIRouter(prefix="/screening", tags=["Screening"])


@router.post(
    "/analyze",
    status_code=status.HTTP_201_CREATED,
    summary="Analyze candidate against a job",
    description="Runs the LangGraph + Gemini screening pipeline for a candidate and job, returning scores and explainable insights.",
)
async def analyze_candidate(
    payload: ScreeningRunRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    return await run_single_screening(payload=payload, user=user)


@router.get(
    "/results/{screening_id}",
    summary="Get screening analysis results",
    description="Retrieves the complete explainable AI screening report by screening ID.",
)
async def get_screening_results(
    screening_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    return await get_screening(screening_id=screening_id, user=user)
