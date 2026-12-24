from datetime import datetime, timezone
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from app.core.logging import logger
from app.core.security import AuthenticatedUser, get_current_user
from app.db.supabase import get_supabase_admin
from app.schemas.screening import (
    BatchScreeningRequest,
    BatchStatusRequest,
    BulkScreenAllRequest,
    CompareRequest,
    HumanDecisionRequest,
    ScreeningRunRequest,
)
from app.services.screening_service import execute_screening_pipeline

router = APIRouter(prefix="/screenings", tags=["Screenings"])


def _safe_execute_screening(screening_id: str, recruiter_id: str) -> None:
    """Run screening pipeline inside a background task without crashing the worker on failure."""
    try:
        execute_screening_pipeline(screening_id, recruiter_id)
    except Exception as exc:
        logger.error("Background screening %s failed: %s", screening_id, exc)


def _resolve_resume_id(supabase, candidate_id: str, recruiter_id: str, resume_id: str | None) -> str:
    if resume_id:
        resp = (
            supabase.table("resumes")
            .select("id")
            .eq("id", resume_id)
            .eq("candidate_id", candidate_id)
            .eq("recruiter_id", recruiter_id)
            .execute()
        )
        if not resp.data:
            raise HTTPException(status_code=404, detail="Resume not found for candidate")
        return resume_id

    resp = (
        supabase.table("resumes")
        .select("id")
        .eq("candidate_id", candidate_id)
        .eq("recruiter_id", recruiter_id)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=400, detail="Candidate has no uploaded resume to screen")
    return resp.data[0]["id"]


def _enrich_comparison_row(row: dict) -> dict:
    """Attach structured selection_reasons, rejection_reasons, and projects_and_achievements."""
    skills = row.get("skills_analysis") or {}
    exp = row.get("experience_analysis") or {}
    edu = row.get("education_analysis") or {}
    strengths = row.get("strengths") or []
    gaps = row.get("gaps") or []

    selection_reasons = list(exp.get("selection_reasons") or [])
    rejection_reasons = list(exp.get("rejection_reasons") or [])
    projects = list(exp.get("projects_and_achievements") or [])

    # Grounded fallback for older screening records created before comparison enrichment
    if not selection_reasons:
        matched_req = skills.get("matched_required_skills") or []
        if matched_req:
            selection_reasons.append(f"Matched required skills from resume: {', '.join(matched_req)}.")
        if exp.get("relevant_roles"):
            selection_reasons.append(
                f"Relevant experience in roles: {', '.join(exp['relevant_roles'])} "
                f"({exp.get('estimated_relevant_years', 0)} yrs)."
            )
        if edu.get("highest_degree"):
            selection_reasons.append(f"Education listed in resume: {edu['highest_degree']}.")
        selection_reasons.extend(strengths)
        if not selection_reasons:
            selection_reasons.append("Information not available in resume.")

    if not rejection_reasons:
        missing_req = skills.get("missing_required_skills") or []
        if missing_req:
            rejection_reasons.append(f"Missing required job skills in resume: {', '.join(missing_req)}.")
        if edu and edu.get("meets_requirement") is False:
            rejection_reasons.append(
                edu.get("rationale") or "Education requirement not clearly satisfied in resume."
            )
        rejection_reasons.extend(gaps)
        if not rejection_reasons:
            rejection_reasons.append("No major skill or qualification gaps identified against this job description.")

    if not projects:
        projects = ["Information not available in resume"]

    row["selection_reasons"] = selection_reasons
    row["rejection_reasons"] = rejection_reasons
    row["projects_and_achievements"] = projects
    return row


@router.get("")
async def list_screenings(
    job_id: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    decision: str | None = Query(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    query = (
        supabase.table("screenings")
        .select(
            "id, job_id, candidate_id, resume_id, status, overall_score, skills_score, "
            "experience_score, education_score, ai_recommendation, human_decision, created_at, "
            "jobs(id, title, department), candidates(id, full_name, email, current_title)"
        )
        .eq("recruiter_id", user.id)
        .order("created_at", desc=True)
    )
    if job_id:
        query = query.eq("job_id", job_id)
    if status_filter:
        query = query.eq("status", status_filter)
    if decision:
        query = query.eq("human_decision", decision)
    return query.execute().data


@router.post("/run", status_code=status.HTTP_201_CREATED)
async def run_single_screening(
    payload: ScreeningRunRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()

    job_resp = (
        supabase.table("jobs")
        .select("id")
        .eq("id", payload.job_id)
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not job_resp.data:
        raise HTTPException(status_code=404, detail="Job not found")

    resume_id = _resolve_resume_id(supabase, payload.candidate_id, user.id, payload.resume_id)

    record = (
        supabase.table("screenings")
        .insert(
            {
                "job_id": payload.job_id,
                "candidate_id": payload.candidate_id,
                "resume_id": resume_id,
                "recruiter_id": user.id,
                "status": "pending",
            }
        )
        .execute()
        .data[0]
    )

    try:
        completed = execute_screening_pipeline(record["id"], user.id)
        return completed
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"AI screening failed: {str(exc)}") from exc


@router.post("/batch", status_code=status.HTTP_202_ACCEPTED)
async def run_batch_screening(
    payload: BatchScreeningRequest,
    background_tasks: BackgroundTasks,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    job_resp = (
        supabase.table("jobs")
        .select("id")
        .eq("id", payload.job_id)
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not job_resp.data:
        raise HTTPException(status_code=404, detail="Job not found")

    created_ids: list[str] = []
    for candidate_id in payload.candidate_ids:
        resume_id = _resolve_resume_id(supabase, candidate_id, user.id, None)
        rec = (
            supabase.table("screenings")
            .insert(
                {
                    "job_id": payload.job_id,
                    "candidate_id": candidate_id,
                    "resume_id": resume_id,
                    "recruiter_id": user.id,
                    "status": "pending",
                }
            )
            .execute()
            .data[0]
        )
        created_ids.append(rec["id"])
        background_tasks.add_task(_safe_execute_screening, rec["id"], user.id)

    return {"queued": len(created_ids), "screening_ids": created_ids}


@router.post("/bulk-all", status_code=status.HTTP_202_ACCEPTED)
async def bulk_screen_all_candidates(
    payload: BulkScreenAllRequest,
    background_tasks: BackgroundTasks,
    user: AuthenticatedUser = Depends(get_current_user),
):
    """Screen all eligible uploaded candidates for a job, skipping already-screened and optionally retrying failed."""
    supabase = get_supabase_admin()

    job_resp = (
        supabase.table("jobs")
        .select("id, title")
        .eq("id", payload.job_id)
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not job_resp.data:
        raise HTTPException(status_code=404, detail="Job not found")

    # Fetch all uploaded resumes with non-empty text
    resumes_resp = (
        supabase.table("resumes")
        .select("id, candidate_id, raw_text, created_at")
        .eq("recruiter_id", user.id)
        .order("created_at", desc=True)
        .execute()
    )

    latest_resume_by_candidate: dict[str, str] = {}
    for r in resumes_resp.data:
        cid = r.get("candidate_id")
        if not cid or cid in latest_resume_by_candidate:
            continue
        if (r.get("raw_text") or "").strip():
            latest_resume_by_candidate[cid] = r["id"]

    if payload.candidate_ids:
        target_candidates = [
            cid for cid in dict.fromkeys(payload.candidate_ids) if cid in latest_resume_by_candidate
        ]
    else:
        target_candidates = list(latest_resume_by_candidate.keys())

    if not target_candidates:
        return {
            "job_id": payload.job_id,
            "total_eligible": 0,
            "queued": 0,
            "skipped_already_screened": 0,
            "retried_failed": 0,
            "screening_ids": [],
        }

    # Check existing screenings for this job to avoid duplicate work
    existing_resp = (
        supabase.table("screenings")
        .select("id, candidate_id, status, created_at")
        .eq("job_id", payload.job_id)
        .eq("recruiter_id", user.id)
        .order("created_at", desc=True)
        .execute()
    )

    latest_screening_by_candidate: dict[str, dict] = {}
    for s in existing_resp.data:
        cid = s.get("candidate_id")
        if cid and cid not in latest_screening_by_candidate:
            latest_screening_by_candidate[cid] = s

    queued_ids: list[str] = []
    skipped = 0
    retried = 0
    now = datetime.now(timezone.utc).isoformat()

    for cid in target_candidates:
        resume_id = latest_resume_by_candidate[cid]
        existing = latest_screening_by_candidate.get(cid)

        if existing:
            ex_status = existing.get("status")
            if ex_status in ("completed", "pending", "processing"):
                skipped += 1
                continue
            if ex_status == "failed" and payload.retry_failed:
                supabase.table("screenings").update(
                    {
                        "status": "pending",
                        "error_message": "",
                        "resume_id": resume_id,
                        "updated_at": now,
                    }
                ).eq("id", existing["id"]).execute()
                queued_ids.append(existing["id"])
                retried += 1
                background_tasks.add_task(_safe_execute_screening, existing["id"], user.id)
                continue

        rec = (
            supabase.table("screenings")
            .insert(
                {
                    "job_id": payload.job_id,
                    "candidate_id": cid,
                    "resume_id": resume_id,
                    "recruiter_id": user.id,
                    "status": "pending",
                }
            )
            .execute()
            .data[0]
        )
        queued_ids.append(rec["id"])
        background_tasks.add_task(_safe_execute_screening, rec["id"], user.id)

    return {
        "job_id": payload.job_id,
        "total_eligible": len(target_candidates),
        "queued": len(queued_ids),
        "skipped_already_screened": skipped,
        "retried_failed": retried,
        "screening_ids": queued_ids,
    }


@router.post("/batch-status")
async def get_batch_status(
    payload: BatchStatusRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    """Return real-time progress counts for a list of screening IDs."""
    supabase = get_supabase_admin()
    resp = (
        supabase.table("screenings")
        .select("id, candidate_id, status, error_message, overall_score, ai_recommendation")
        .eq("recruiter_id", user.id)
        .in_("id", payload.screening_ids)
        .execute()
    )

    rows = resp.data
    completed = sum(1 for r in rows if r["status"] == "completed")
    failed = sum(1 for r in rows if r["status"] == "failed")
    pending = sum(1 for r in rows if r["status"] in ("pending", "processing"))

    return {
        "total": len(payload.screening_ids),
        "completed": completed,
        "pending": pending,
        "failed": failed,
        "items": rows,
    }


@router.post("/compare")
async def compare_candidates(
    payload: CompareRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("screenings")
        .select(
            "*, candidates(*), jobs(id, title, department, location, description, required_skills, preferred_skills, min_experience_years, education_level)"
        )
        .eq("job_id", payload.job_id)
        .eq("recruiter_id", user.id)
        .eq("status", "completed")
        .in_("candidate_id", payload.candidate_ids)
        .order("created_at", desc=True)
        .execute()
    )

    # Deduplicate to latest screening per candidate
    latest_by_candidate: dict[str, dict] = {}
    for row in resp.data:
        cid = row["candidate_id"]
        if cid not in latest_by_candidate:
            latest_by_candidate[cid] = _enrich_comparison_row(row)

    return list(latest_by_candidate.values())


@router.get("/{screening_id}")
async def get_screening(
    screening_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("screenings")
        .select("*, jobs(*), candidates(*), resumes(id, file_name, file_type, raw_text)")
        .eq("id", screening_id)
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=404, detail="Screening report not found")
    return _enrich_comparison_row(resp.data[0])


@router.patch("/{screening_id}/decision")
async def update_human_decision(
    screening_id: str,
    payload: HumanDecisionRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    existing_resp = (
        supabase.table("screenings")
        .select("id, human_decision")
        .eq("id", screening_id)
        .eq("recruiter_id", user.id)
        .execute()
    )
    if not existing_resp.data:
        raise HTTPException(status_code=404, detail="Screening not found")

    prev_decision = existing_resp.data[0]["human_decision"]
    now = datetime.now(timezone.utc).isoformat()

    updated = (
        supabase.table("screenings")
        .update(
            {
                "human_decision": payload.human_decision,
                "human_notes": payload.human_notes,
                "reviewed_at": now,
                "updated_at": now,
            }
        )
        .eq("id", screening_id)
        .execute()
        .data[0]
    )

    supabase.table("screening_history").insert(
        {
            "screening_id": screening_id,
            "recruiter_id": user.id,
            "action_type": "decision_updated",
            "previous_decision": prev_decision,
            "new_decision": payload.human_decision,
            "notes": payload.human_notes,
        }
    ).execute()

    return updated
