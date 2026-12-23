from collections import Counter
from fastapi import APIRouter, Depends
from app.core.security import AuthenticatedUser, get_current_user
from app.db.supabase import get_supabase_admin

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats")
async def get_dashboard_stats(user: AuthenticatedUser = Depends(get_current_user)):
    supabase = get_supabase_admin()

    jobs = (
        supabase.table("jobs")
        .select("id, title, status")
        .eq("recruiter_id", user.id)
        .execute()
        .data
    )
    candidates = (
        supabase.table("candidates")
        .select("id")
        .eq("recruiter_id", user.id)
        .execute()
        .data
    )
    screenings = (
        supabase.table("screenings")
        .select(
            "id, job_id, status, overall_score, ai_recommendation, human_decision, created_at, "
            "jobs(title), candidates(full_name, current_title)"
        )
        .eq("recruiter_id", user.id)
        .order("created_at", desc=True)
        .execute()
        .data
    )

    completed = [s for s in screenings if s["status"] == "completed"]
    avg_score = (
        round(sum(float(s["overall_score"] or 0) for s in completed) / len(completed), 1)
        if completed
        else 0.0
    )

    rec_counts = Counter(s["ai_recommendation"] for s in completed)
    decision_counts = Counter(s["human_decision"] for s in completed)

    return {
        "kpis": {
            "total_jobs": len(jobs),
            "open_jobs": sum(1 for j in jobs if j["status"] == "open"),
            "total_candidates": len(candidates),
            "total_screenings": len(completed),
            "pending_reviews": sum(1 for s in completed if s["human_decision"] == "pending_review"),
            "shortlisted_count": sum(
                1 for s in completed if s["human_decision"] in ("shortlisted", "interview")
            ),
            "average_score": avg_score,
        },
        "recommendation_distribution": [
            {"name": "Strong Match", "key": "strong_match", "value": rec_counts.get("strong_match", 0)},
            {"name": "Potential Match", "key": "potential_match", "value": rec_counts.get("potential_match", 0)},
            {"name": "Needs Review", "key": "needs_review", "value": rec_counts.get("needs_review", 0)},
            {"name": "Low Match", "key": "low_match", "value": rec_counts.get("low_match", 0)},
        ],
        "decision_distribution": [
            {"name": "Pending Review", "value": decision_counts.get("pending_review", 0)},
            {"name": "Shortlisted", "value": decision_counts.get("shortlisted", 0)},
            {"name": "Interview", "value": decision_counts.get("interview", 0)},
            {"name": "On Hold", "value": decision_counts.get("hold", 0)},
            {"name": "Rejected", "value": decision_counts.get("rejected", 0)},
        ],
        "recent_screenings": screenings[:8],
    }
