from datetime import datetime, timezone
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from app.core.config import get_settings
from app.core.logging import logger
from app.core.security import AuthenticatedUser, get_current_user
from app.db.supabase import get_supabase_admin
from app.services.resume_parser import extract_resume_text, parse_resume_with_gemini
from app.services.storage_service import upload_resume_file, get_resume_signed_url

router = APIRouter(prefix="/resumes", tags=["Resumes"])

ALLOWED_EXTENSIONS = {"pdf", "docx"}


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_resume(
    file: UploadFile = File(...),
    candidate_id: str | None = Form(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
):
    settings = get_settings()
    supabase = get_supabase_admin()

    filename = file.filename or "resume.pdf"
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX files are supported.",
        )

    file_bytes = await file.read()
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(file_bytes) > settings.max_resume_size_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"File exceeds {settings.MAX_RESUME_SIZE_MB} MB limit.",
        )

    # Extract text deterministically first
    try:
        raw_text = extract_resume_text(file_bytes, ext)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Failed to extract text: {str(exc)}") from exc

    if not raw_text.strip():
        raise HTTPException(
            status_code=422,
            detail="No readable text found in resume. Scanned image-only PDFs are not supported.",
        )

    # Parse structured profile with Gemini
    parse_status = "completed"
    parse_error = ""
    parsed_profile_dict = {}
    try:
        parsed_profile = parse_resume_with_gemini(raw_text)
        parsed_profile_dict = parsed_profile.model_dump()
    except Exception as exc:
        parse_status = "failed"
        parse_error = str(exc)

    # Create or update candidate record
    if not candidate_id:
        candidate_payload = {
            "recruiter_id": user.id,
            "full_name": parsed_profile_dict.get("full_name") or filename.rsplit(".", 1)[0],
            "email": parsed_profile_dict.get("email", ""),
            "phone": parsed_profile_dict.get("phone", ""),
            "location": parsed_profile_dict.get("location", ""),
            "linkedin_url": parsed_profile_dict.get("linkedin_url", ""),
            "current_title": parsed_profile_dict.get("current_title", ""),
            "total_experience_years": parsed_profile_dict.get("total_experience_years", 0.0),
            "education_summary": parsed_profile_dict.get("education_summary", ""),
            "parsed_data": parsed_profile_dict,
        }
        cand_resp = supabase.table("candidates").insert(candidate_payload).execute()
        candidate = cand_resp.data[0]
        candidate_id = candidate["id"]
    else:
        cand_check = (
            supabase.table("candidates")
            .select("*")
            .eq("id", candidate_id)
            .eq("recruiter_id", user.id)
            .execute()
        )
        if not cand_check.data:
            raise HTTPException(status_code=404, detail="Candidate not found")
        candidate = cand_check.data[0]
        if parsed_profile_dict:
            candidate = (
                supabase.table("candidates")
                .update(
                    {
                        "parsed_data": parsed_profile_dict,
                        "updated_at": datetime.now(timezone.utc).isoformat(),
                    }
                )
                .eq("id", candidate_id)
                .execute()
                .data[0]
            )

    content_type = (
        "application/pdf"
        if ext == "pdf"
        else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )
    try:
        storage_path = upload_resume_file(user.id, candidate_id, filename, file_bytes, content_type)
    except Exception as exc:
        logger.exception("Failed to upload resume to Supabase Storage")
        raise HTTPException(
            status_code=500,
            detail=f"Storage upload failed: {str(exc)}",
        ) from exc

    resume_payload = {
        "candidate_id": candidate_id,
        "recruiter_id": user.id,
        "file_name": filename,
        "file_path": storage_path,
        "file_type": ext,
        "file_size_bytes": len(file_bytes),
        "raw_text": raw_text,
        "parse_status": parse_status,
        "parse_error": parse_error,
        "parsed_at": datetime.now(timezone.utc).isoformat() if parse_status == "completed" else None,
    }
    try:
        resume_resp = supabase.table("resumes").insert(resume_payload).execute()
    except Exception as exc:
        logger.exception("Failed to save resume record in database")
        raise HTTPException(
            status_code=500,
            detail=f"Database save failed: {str(exc)}",
        ) from exc

    return {
        "resume": resume_resp.data[0],
        "candidate": candidate,
    }


@router.get("/{resume_id}")
async def get_resume(
    resume_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("resumes")
        .select("*")
        .eq("id", resume_id)
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=404, detail="Resume not found")
    return resp.data[0]


@router.get("/{resume_id}/download")
async def download_resume(
    resume_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("resumes")
        .select("file_path, file_name")
        .eq("id", resume_id)
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=404, detail="Resume not found")
    url = get_resume_signed_url(resp.data[0]["file_path"])
    return {"url": url, "file_name": resp.data[0]["file_name"]}


@router.post("/{resume_id}/reparse")
async def reparse_resume(
    resume_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("resumes")
        .select("*")
        .eq("id", resume_id)
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=404, detail="Resume not found")
    resume = resp.data[0]
    if not resume.get("raw_text"):
        raise HTTPException(status_code=400, detail="Resume has no raw text")

    parsed = parse_resume_with_gemini(resume["raw_text"]).model_dump()
    supabase.table("resumes").update(
        {
            "parse_status": "completed",
            "parse_error": "",
            "parsed_at": datetime.now(timezone.utc).isoformat(),
        }
    ).eq("id", resume_id).execute()

    cand_resp = (
        supabase.table("candidates")
        .update(
            {
                "full_name": parsed.get("full_name") or "Unknown Candidate",
                "email": parsed.get("email", ""),
                "phone": parsed.get("phone", ""),
                "location": parsed.get("location", ""),
                "linkedin_url": parsed.get("linkedin_url", ""),
                "current_title": parsed.get("current_title", ""),
                "total_experience_years": parsed.get("total_experience_years", 0.0),
                "education_summary": parsed.get("education_summary", ""),
                "parsed_data": parsed,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        .eq("id", resume["candidate_id"])
        .execute()
    )
    return {"parsed_data": parsed, "candidate": cand_resp.data[0]}
