from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class JobCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    department: str = ""
    location: str = "Remote"
    employment_type: str = "Full-time"
    description: str = Field(..., min_length=1)
    required_skills: List[str] = Field(default_factory=list)
    preferred_skills: List[str] = Field(default_factory=list)
    min_experience_years: float = Field(default=0, ge=0, le=50)
    education_level: str = "Any"
    status: Literal["open", "paused", "closed"] = "open"


class JobUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    department: Optional[str] = None
    location: Optional[str] = None
    employment_type: Optional[str] = None
    description: Optional[str] = Field(default=None, min_length=1)
    required_skills: Optional[List[str]] = None
    preferred_skills: Optional[List[str]] = None
    min_experience_years: Optional[float] = Field(default=None, ge=0, le=50)
    education_level: Optional[str] = None
    status: Optional[Literal["open", "paused", "closed"]] = None


class JobResponse(BaseModel):
    id: str
    recruiter_id: str
    title: str
    department: str
    location: str
    employment_type: str
    description: str
    required_skills: List[str]
    preferred_skills: List[str]
    min_experience_years: float
    education_level: str
    status: str
    created_at: str
    updated_at: str
