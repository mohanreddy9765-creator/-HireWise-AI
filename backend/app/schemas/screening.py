from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class ScreeningRunRequest(BaseModel):
    job_id: str
    candidate_id: str
    resume_id: Optional[str] = None


class BatchScreeningRequest(BaseModel):
    job_id: str
    candidate_ids: List[str] = Field(..., min_length=1, max_length=50)


class BulkScreenAllRequest(BaseModel):
    job_id: str
    candidate_ids: Optional[List[str]] = None
    retry_failed: bool = True


class BatchStatusRequest(BaseModel):
    screening_ids: List[str] = Field(..., min_length=1, max_length=200)


class HumanDecisionRequest(BaseModel):
    human_decision: Literal["pending_review", "shortlisted", "interview", "hold", "rejected"]
    human_notes: str = ""


class CompareRequest(BaseModel):
    job_id: str
    candidate_ids: List[str] = Field(..., min_length=2, max_length=10)


# --- Structured LLM Output Schemas ---

class SkillsEvaluationOutput(BaseModel):
    skills_score: float = Field(..., ge=0, le=100)
    matched_required_skills: List[str] = Field(default_factory=list)
    missing_required_skills: List[str] = Field(default_factory=list)
    matched_preferred_skills: List[str] = Field(default_factory=list)
    transferable_skills: List[str] = Field(default_factory=list)
    evidence: List[str] = Field(default_factory=list)
    rationale: str = ""


class ExperienceEvaluationOutput(BaseModel):
    experience_score: float = Field(..., ge=0, le=100)
    estimated_relevant_years: float = Field(default=0.0, ge=0)
    seniority_alignment: str = ""
    relevant_roles: List[str] = Field(default_factory=list)
    projects_and_achievements: List[str] = Field(default_factory=list)
    evidence: List[str] = Field(default_factory=list)
    rationale: str = ""


class EducationEvaluationOutput(BaseModel):
    education_score: float = Field(..., ge=0, le=100)
    meets_requirement: bool = False
    highest_degree: str = ""
    relevant_certifications: List[str] = Field(default_factory=list)
    evidence: List[str] = Field(default_factory=list)
    rationale: str = ""


class SynthesisOutput(BaseModel):
    strengths: List[str] = Field(default_factory=list)
    gaps: List[str] = Field(default_factory=list)
    selection_reasons: List[str] = Field(default_factory=list)
    rejection_reasons: List[str] = Field(default_factory=list)
    interview_questions: List[str] = Field(default_factory=list)
    ai_recommendation: Literal["strong_match", "potential_match", "needs_review", "low_match"]
    ai_summary: str = ""
