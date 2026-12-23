import time
from datetime import datetime, timezone
from app.core.config import get_settings
from app.db.supabase import get_supabase_admin
from app.agents.graph import get_screening_graph


def execute_screening_pipeline(screening_id: str, recruiter_id: str) -> dict:
    """Execute the LangGraph screening workflow for an existing screening record."""
    supabase = get_supabase_admin()
    settings = get_settings()
    start_ms = time.perf_counter()

    # Mark processing
    supabase.table("screenings").update({"status": "processing"}).eq("id", screening_id).eq(
        "recruiter_id", recruiter_id
    ).execute()

    try:
        screening_resp = (
            supabase.table("screenings")
            .select("*")
            .eq("id", screening_id)
            .eq("recruiter_id", recruiter_id)
            .single()
            .execute()
        )
        screening = screening_resp.data

        job = (
            supabase.table("jobs")
            .select("*")
            .eq("id", screening["job_id"])
            .eq("recruiter_id", recruiter_id)
            .single()
            .execute()
            .data
        )
        candidate = (
            supabase.table("candidates")
            .select("*")
            .eq("id", screening["candidate_id"])
            .eq("recruiter_id", recruiter_id)
            .single()
            .execute()
            .data
        )
        resume = (
            supabase.table("resumes")
            .select("*")
            .eq("id", screening["resume_id"])
            .eq("recruiter_id", recruiter_id)
            .single()
            .execute()
            .data
        )

        # Fetch recruiter settings (or fallback defaults)
        rec_settings_resp = (
            supabase.table("recruiter_settings")
            .select("*")
            .eq("recruiter_id", recruiter_id)
            .execute()
        )
        rec_settings = rec_settings_resp.data[0] if rec_settings_resp.data else {}
        weights = {
            "skills": rec_settings.get("weight_skills", 50),
            "experience": rec_settings.get("weight_experience", 35),
            "education": rec_settings.get("weight_education", 15),
        }
        model_name = rec_settings.get("default_model") or settings.DEFAULT_GEMINI_MODEL

        raw_text = resume.get("raw_text", "")
        if not raw_text.strip():
            raise ValueError("Resume has no extracted text to screen.")

        graph = get_screening_graph()
        final_state = graph.invoke(
            {
                "job": job,
                "candidate": candidate,
                "resume_text": raw_text,
                "weights": weights,
                "model_name": model_name,
            }
        )

        elapsed_ms = int((time.perf_counter() - start_ms) * 1000)

        experience_analysis = dict(final_state.get("experience_analysis") or {})
        experience_analysis["selection_reasons"] = final_state.get("selection_reasons", [])
        experience_analysis["rejection_reasons"] = final_state.get("rejection_reasons", [])

        update_payload = {
            "status": "completed",
            "error_message": "",
            "overall_score": final_state["overall_score"],
            "skills_score": final_state["skills_score"],
            "experience_score": final_state["experience_score"],
            "education_score": final_state["education_score"],
            "skills_analysis": final_state["skills_analysis"],
            "experience_analysis": experience_analysis,
            "education_analysis": final_state["education_analysis"],
            "strengths": final_state["strengths"],
            "gaps": final_state["gaps"],
            "interview_questions": final_state["interview_questions"],
            "ai_recommendation": final_state["ai_recommendation"],
            "ai_summary": final_state["ai_summary"],
            "model_used": model_name,
            "processing_time_ms": elapsed_ms,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }

        updated = (
            supabase.table("screenings")
            .update(update_payload)
            .eq("id", screening_id)
            .execute()
            .data[0]
        )

        # Log to screening_history
        supabase.table("screening_history").insert(
            {
                "screening_id": screening_id,
                "recruiter_id": recruiter_id,
                "action_type": "ai_screened",
                "previous_decision": "",
                "new_decision": "pending_review",
                "notes": f"AI Screening completed ({final_state['ai_recommendation']}, score {final_state['overall_score']})",
            }
        ).execute()

        return updated

    except Exception as exc:
        supabase.table("screenings").update(
            {
                "status": "failed",
                "error_message": str(exc),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
        ).eq("id", screening_id).execute()
        raise
