import json
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import SystemMessage, HumanMessage
from tenacity import retry, stop_after_attempt, wait_exponential

from app.core.config import get_settings
from app.agents.state import ScreeningState
from app.agents.prompts import (
    SKILLS_SYSTEM_PROMPT,
    EXPERIENCE_SYSTEM_PROMPT,
    EDUCATION_SYSTEM_PROMPT,
    SYNTHESIS_SYSTEM_PROMPT,
)
from app.schemas.screening import (
    SkillsEvaluationOutput,
    ExperienceEvaluationOutput,
    EducationEvaluationOutput,
    SynthesisOutput,
)


LEGACY_MODEL_MAP = {
    "gemini-2.5-flash": "gemini-3.5-flash-lite",
    "gemini-2.5-pro": "gemini-3.5-flash",
}


def _get_llm(model_name: str | None) -> ChatGoogleGenerativeAI:
    settings = get_settings()
    if not settings.GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is not configured in backend/.env")
    resolved_model = model_name or settings.DEFAULT_GEMINI_MODEL
    resolved_model = LEGACY_MODEL_MAP.get(resolved_model, resolved_model)
    return ChatGoogleGenerativeAI(
        model=resolved_model,
        google_api_key=settings.GEMINI_API_KEY,
        temperature=0.15,
    )


def validate_context_node(state: ScreeningState) -> dict:
    """Entry node verifying resume text and weights are normalized."""
    weights = state.get("weights") or {"skills": 50, "experience": 35, "education": 15}
    return {"weights": weights}


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=8))
def skills_matching_node(state: ScreeningState) -> dict:
    """Evaluate candidate skills against job required & preferred skills."""
    llm = _get_llm(state.get("model_name")).with_structured_output(SkillsEvaluationOutput)
    job = state["job"]
    resume_text = state["resume_text"][:24000]

    prompt = (
        f"Job Title: {job.get('title')}\n"
        f"Required Skills: {json.dumps(job.get('required_skills', []))}\n"
        f"Preferred Skills: {json.dumps(job.get('preferred_skills', []))}\n"
        f"Job Description:\n{job.get('description', '')[:4000]}\n\n"
        f"Candidate Resume:\n{resume_text}"
    )
    result: SkillsEvaluationOutput = llm.invoke([
        SystemMessage(content=SKILLS_SYSTEM_PROMPT),
        HumanMessage(content=prompt),
    ])
    return {
        "skills_score": round(float(result.skills_score), 2),
        "skills_analysis": result.model_dump(),
    }


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=8))
def experience_analysis_node(state: ScreeningState) -> dict:
    """Evaluate candidate work experience against job requirements."""
    llm = _get_llm(state.get("model_name")).with_structured_output(ExperienceEvaluationOutput)
    job = state["job"]
    resume_text = state["resume_text"][:24000]

    prompt = (
        f"Job Title: {job.get('title')}\n"
        f"Minimum Experience Years: {job.get('min_experience_years', 0)}\n"
        f"Job Description:\n{job.get('description', '')[:4000]}\n\n"
        f"Candidate Resume:\n{resume_text}"
    )
    result: ExperienceEvaluationOutput = llm.invoke([
        SystemMessage(content=EXPERIENCE_SYSTEM_PROMPT),
        HumanMessage(content=prompt),
    ])
    return {
        "experience_score": round(float(result.experience_score), 2),
        "experience_analysis": result.model_dump(),
    }


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=8))
def education_analysis_node(state: ScreeningState) -> dict:
    """Evaluate candidate education and certifications against job requirements."""
    llm = _get_llm(state.get("model_name")).with_structured_output(EducationEvaluationOutput)
    job = state["job"]
    resume_text = state["resume_text"][:24000]

    prompt = (
        f"Job Title: {job.get('title')}\n"
        f"Required Education Level: {job.get('education_level', 'Any')}\n"
        f"Job Description:\n{job.get('description', '')[:3000]}\n\n"
        f"Candidate Resume:\n{resume_text}"
    )
    result: EducationEvaluationOutput = llm.invoke([
        SystemMessage(content=EDUCATION_SYSTEM_PROMPT),
        HumanMessage(content=prompt),
    ])
    return {
        "education_score": round(float(result.education_score), 2),
        "education_analysis": result.model_dump(),
    }


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=8))
def synthesis_node(state: ScreeningState) -> dict:
    """Compute weighted overall score and synthesize explainable screening report."""
    weights = state["weights"]
    w_skills = weights.get("skills", 50) / 100.0
    w_exp = weights.get("experience", 35) / 100.0
    w_edu = weights.get("education", 15) / 100.0

    overall_score = round(
        state["skills_score"] * w_skills
        + state["experience_score"] * w_exp
        + state["education_score"] * w_edu,
        2,
    )

    llm = _get_llm(state.get("model_name")).with_structured_output(SynthesisOutput)
    prompt = (
        f"Job Title: {state['job'].get('title')}\n"
        f"Weighted Overall Score: {overall_score}/100 "
        f"(Skills: {state['skills_score']}, Experience: {state['experience_score']}, Education: {state['education_score']})\n\n"
        f"Skills Analysis:\n{json.dumps(state['skills_analysis'])}\n\n"
        f"Experience Analysis:\n{json.dumps(state['experience_analysis'])}\n\n"
        f"Education Analysis:\n{json.dumps(state['education_analysis'])}\n"
    )
    result: SynthesisOutput = llm.invoke([
        SystemMessage(content=SYNTHESIS_SYSTEM_PROMPT),
        HumanMessage(content=prompt),
    ])
    return {
        "overall_score": overall_score,
        "strengths": result.strengths,
        "gaps": result.gaps,
        "selection_reasons": result.selection_reasons,
        "rejection_reasons": result.rejection_reasons,
        "interview_questions": result.interview_questions,
        "ai_recommendation": result.ai_recommendation,
        "ai_summary": result.ai_summary,
    }
