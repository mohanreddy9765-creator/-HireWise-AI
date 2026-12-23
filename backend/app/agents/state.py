from typing import Any, Dict, TypedDict


class ScreeningState(TypedDict, total=False):
    """Shared state flowing through the HireWise AI LangGraph screening pipeline."""

    # Inputs
    job: Dict[str, Any]
    candidate: Dict[str, Any]
    resume_text: str
    weights: Dict[str, int]
    model_name: str

    # Intermediate parallel node outputs
    skills_analysis: Dict[str, Any]
    skills_score: float

    experience_analysis: Dict[str, Any]
    experience_score: float

    education_analysis: Dict[str, Any]
    education_score: float

    # Final synthesized outputs
    overall_score: float
    strengths: list[str]
    gaps: list[str]
    selection_reasons: list[str]
    rejection_reasons: list[str]
    interview_questions: list[str]
    ai_recommendation: str
    ai_summary: str
