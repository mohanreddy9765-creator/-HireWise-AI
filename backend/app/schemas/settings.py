from typing import Optional
from pydantic import BaseModel, Field, model_validator


class RecruiterSettingsUpdate(BaseModel):
    weight_skills: int = Field(..., ge=0, le=100)
    weight_experience: int = Field(..., ge=0, le=100)
    weight_education: int = Field(..., ge=0, le=100)
    default_model: str = "gemini-3.5-flash-lite"
    auto_parse_on_upload: bool = True

    @model_validator(mode="after")
    def validate_weights_sum(self) -> "RecruiterSettingsUpdate":
        total = self.weight_skills + self.weight_experience + self.weight_education
        if total != 100:
            raise ValueError(f"Scoring weights must sum to 100 (got {total})")
        return self


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None
