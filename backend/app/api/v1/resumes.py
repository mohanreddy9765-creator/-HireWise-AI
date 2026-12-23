import re
from datetime import datetime, timezone
from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile, status
from app.core.config import get_settings
from app.core.logging import logger
from app.core.security import AuthenticatedUser, get_current_user
from app.db.supabase import get_supabase_admin
from app.services.resume_parser import extract_resume_text, parse_resume_with_gemini
from app.services.storage_service import upload_resume_file, get_resume_signed_url

router = APIRouter(prefix="/resumes", tags=["Resumes"])

ALLOWED_EXTENSIONS = {"pdf", "docx"}

_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_PHONE_RE = re.compile(r"(?:\+?\d[\d\s\-().]{7,}\d)")


def _quick_extract_basics(raw_text: str, filename: str) -> dict:
    """Instant regex extraction for immediate candidate creation before Gemini finishes."""
    email_match = _EMAIL_RE.search(raw_text)
    phone_match = _PHONE_RE.search(raw_text)
    first_line = next((ln.strip() for ln in raw_text.splitlines() if ln.strip()), "")
    fallback_name = filename.rsplit(".", 1)[0].replace("_", " ").strip()
    candidate_name = first_line[:60] if 2 <= len(first_line.split()) <= 4 and "@" not in first_line else fallback_name
    return {
        "full_name": candidate_name or fallback_name or "Unknown Candidate",
        "email": email_match.group(0) if email_match else "",
        "phone": phone_match.group(0).strip() if phone_match else "",
    }


def _parse_and_enrich_resume_bg(resume_id: str, candidate_id: str, raw_text: str) -> None:
    """Background task: parse resume with Gemini and enrich candidate + resume records."""
    supabase = get_supabase_admin()
    now = datetime.now(timezone.utc).isoformat()
    try:
        parsed_profile = parse_resume_with_gemini(raw_text)
        parsed = parsed_profile.model_dump()

        cand_updates = {
            "parsed_data": parsed,
            "updated_at": now,
        }
        if parsed.get("full_name"):
            cand_updates["full_name"] = parsed["full_name"]
        if parsed.get("email"):
            cand_updates["email"] = parsed["email"]
        if parsed.get("phone"):
            cand_updates["phone"] = parsed["phone"]
        if parsed.get("location"):
            cand_updates["location"] = parsed["location"]
        if parsed.get("linkedin_url"):
            cand_updates["linkedin_url"] = parsed["linkedin_url"]
        if parsed.get("current_title"):
            cand_updates["current_title"] = parsed["current_title"]
        if parsed.get("total_experience_years") is not None:
            cand_updates["total_experience_years"] = parsed["total_experience_years"]
        if parsed.get("education_summary"):
            cand_updates["education_summary"] = parsed["education_summary"]

        supabase.table("candidates").update(cand_updates).eq("id", candidate_id).execute()
        supabase.table("resumes").update(
            {
                "parse_status": "completed",
                "parse_error": "",
                "parsed_at": now,
            }
        ).eq("id", resume_id).execute()
    except Exception as exc:
        logger.warning("Background Gemini resume parse failed for %s: %s", resume_id, exc)
        supabase.table("resumes").update(
            {
                "parse_status": "failed",
                "parse_error": str(exc),
            }
        ).eq("id", resume_id).execute()


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_resume(
    background_tasks: BackgroundTasks,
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

    # Extract text deterministically (~50ms)
    try:
        raw_text = extract_resume_text(file_bytes, ext)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Failed to extract text: {str(exc)}") from exc

    if not raw_text.strip():
        raise HTTPException(
            status_code=422,
            detail="No readable text found in resume. Scanned image-only PDFs are not supported.",
        )

    basics = _quick_extract_basics(raw_text, filename)

    # Create or verify candidate record immediately
    if not candidate_id:
        candidate_payload = {
            "recruiter_id": user.id,
            "full_name": basics["full_name"],
            "email": basics["email"],
            "phone": basics["phone"],
            "location": "",
            "linkedin_url": "",
            "current_title": "",
            "total_experience_years": 0.0,
            "education_summary": "",
            "parsed_data": {},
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
        "parse_status": "pending",
        "parse_error": "",
        "parsed_at": None,
    }
    try:
        resume_resp = supabase.table("resumes").insert(resume_payload).execute()
        resume = resume_resp.data[0]
    except Exception as exc:
        logger.exception("Failed to save resume record in database")
        raise HTTPException(
            status_code=500,
            detail=f"Database save failed: {str(exc)}",
        ) from exc

    # Offload slow Gemini structured parsing to background task for instant upload response
    background_tasks.add_task(_parse_and_enrich_resume_bg, resume["id"], candidate_id, raw_text)

    return {
        "resume": resume,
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
