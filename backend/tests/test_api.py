import io
import pymupdf
from docx import Document
from fastapi.testclient import TestClient
import pytest

from app.main import app
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.candidate import ParsedResumeProfile


# ---- In-Memory Fake Supabase for Fast Endpoint Testing ----
class _FakeResult:
    def __init__(self, data):
        self.data = data


class _FakeTableQuery:
    def __init__(self, store: dict, table_name: str):
        self.store = store
        self.table_name = table_name
        self._op = "select"
        self._payload = None
        self._filters = []
        self._single = False

    def select(self, *_args, **_kwargs):
        self._op = "select"
        return self

    def insert(self, payload):
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload):
        self._op = "update"
        self._payload = payload
        return self

    def delete(self):
        self._op = "delete"
        return self

    def eq(self, key, val):
        self._filters.append(("eq", key, val))
        return self

    def in_(self, key, vals):
        self._filters.append(("in", key, set(vals)))
        return self

    def order(self, *_args, **_kwargs):
        return self

    def limit(self, *_args, **_kwargs):
        return self

    def single(self):
        self._single = True
        return self

    def execute(self):
        rows = self.store.setdefault(self.table_name, [])
        if self._op == "insert":
            item = dict(self._payload)
            item.setdefault("id", f"{self.table_name}-{len(rows) + 1}")
            item.setdefault("created_at", "2026-12-20T00:00:00Z")
            item.setdefault("updated_at", "2026-12-20T00:00:00Z")
            rows.append(item)
            return _FakeResult([item])

        matched = []
        for r in rows:
            ok = True
            for op, k, v in self._filters:
                if op == "eq" and r.get(k) != v:
                    ok = False
                    break
                if op == "in" and r.get(k) not in v:
                    ok = False
                    break
            if ok:
                matched.append(r)

        if self._op == "update":
            for r in matched:
                r.update(self._payload)
            return _FakeResult(matched)

        if self._op == "delete":
            self.store[self.table_name] = [r for r in rows if r not in matched]
            return _FakeResult(matched)

        if self._single:
            return _FakeResult(matched[0] if matched else None)
        return _FakeResult(matched)


class _FakeSupabase:
    def __init__(self):
        self.store = {
            "jobs": [],
            "candidates": [],
            "resumes": [],
            "screenings": [],
            "screening_history": [],
        }

    def table(self, name: str):
        return _FakeTableQuery(self.store, name)


@pytest.fixture()
def client(monkeypatch):
    fake_db = _FakeSupabase()

    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        id="recruiter-1", email="recruiter@hirewise.ai"
    )

    # Patch Supabase admin client across routers
    for mod_path in [
        "app.api.v1.jobs.get_supabase_admin",
        "app.api.v1.candidates.get_supabase_admin",
        "app.api.v1.resumes.get_supabase_admin",
        "app.api.v1.screenings.get_supabase_admin",
    ]:
        monkeypatch.setattr(mod_path, lambda: fake_db)

    # Patch Storage & Gemini calls for isolated unit/integration tests
    monkeypatch.setattr(
        "app.api.v1.resumes.upload_resume_file",
        lambda *_args, **_kwargs: "recruiter-1/cand-1/resume.pdf",
    )
    monkeypatch.setattr(
        "app.api.v1.resumes.parse_resume_with_gemini",
        lambda *_args, **_kwargs: ParsedResumeProfile(
            full_name="Jane Doe",
            email="jane@example.com",
            current_title="Backend Engineer",
            total_experience_years=4.0,
            skills=["Python", "FastAPI", "PostgreSQL"],
        ),
    )

    def _fake_screening_pipeline(screening_id: str, recruiter_id: str):
        for s in fake_db.store["screenings"]:
            if s["id"] == screening_id:
                s.update(
                    {
                        "status": "completed",
                        "overall_score": 88.5,
                        "skills_score": 90.0,
                        "experience_score": 85.0,
                        "education_score": 90.0,
                        "ai_recommendation": "strong_match",
                        "ai_summary": "Strong Python and FastAPI alignment.",
                        "human_decision": "pending_review",
                    }
                )
                return s
        return {}

    monkeypatch.setattr(
        "app.api.v1.screenings.execute_screening_pipeline",
        _fake_screening_pipeline,
    )

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


def _make_pdf_bytes(text: str) -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    return doc.tobytes()


def _make_docx_bytes(text: str) -> bytes:
    doc = Document()
    doc.add_paragraph(text)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_health_endpoints(client: TestClient):
    r1 = client.get("/health")
    assert r1.status_code == 200
    assert r1.json()["status"] == "ok"

    r2 = client.get("/api/v1/health")
    assert r2.status_code == 200
    assert r2.json()["status"] == "ok"


def test_jobs_create_and_list(client: TestClient):
    bad = client.post("/jobs", json={"title": "A", "description": "short"})
    assert bad.status_code == 422

    res = client.post(
        "/jobs",
        json={
            "title": "Senior Python Engineer",
            "department": "Engineering",
            "location": "Remote",
            "description": "Build scalable FastAPI services and LangGraph AI pipelines.",
            "required_skills": ["Python", "FastAPI"],
            "min_experience_years": 3,
        },
    )
    assert res.status_code == 201
    job = res.json()
    assert job["title"] == "Senior Python Engineer"

    listed = client.get("/jobs")
    assert listed.status_code == 200
    assert len(listed.json()) == 1


def test_resume_upload_validation_and_corrupted_files(client: TestClient):
    # Invalid extension
    res_txt = client.post(
        "/resumes/upload",
        files={"file": ("resume.txt", b"hello world", "text/plain")},
    )
    assert res_txt.status_code == 400

    # Empty file
    res_empty = client.post(
        "/resumes/upload",
        files={"file": ("empty.pdf", b"", "application/pdf")},
    )
    assert res_empty.status_code == 400

    # Corrupted PDF
    res_bad_pdf = client.post(
        "/resumes/upload",
        files={"file": ("bad.pdf", b"%PDF-corrupted-bytes", "application/pdf")},
    )
    assert res_bad_pdf.status_code == 422

    # Corrupted DOCX
    res_bad_docx = client.post(
        "/resumes/upload",
        files={
            "file": (
                "bad.docx",
                b"not-a-valid-zip-docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert res_bad_docx.status_code == 422


def test_resume_upload_pdf_and_docx_and_screening_flow(client: TestClient):
    # 1. Create job
    job_res = client.post(
        "/jobs",
        json={
            "title": "Backend AI Engineer",
            "description": "Develop FastAPI and Gemini screening microservices.",
            "required_skills": ["Python", "FastAPI"],
        },
    )
    job_id = job_res.json()["id"]

    # 2. Upload valid PDF
    pdf_bytes = _make_pdf_bytes("Jane Doe\nSenior Python FastAPI Developer\n4 years experience")
    up_pdf = client.post(
        "/resumes/upload",
        files={"file": ("jane_doe.pdf", pdf_bytes, "application/pdf")},
    )
    assert up_pdf.status_code == 201
    cand_id = up_pdf.json()["candidate"]["id"]
    assert "Jane Doe" in up_pdf.json()["resume"]["raw_text"]

    # 3. Upload valid DOCX
    docx_bytes = _make_docx_bytes("John Smith\nPython & PostgreSQL Engineer")
    up_docx = client.post(
        "/resumes/upload",
        files={
            "file": (
                "john_smith.docx",
                docx_bytes,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert up_docx.status_code == 201
    assert "John Smith" in up_docx.json()["resume"]["raw_text"]

    # 4. Candidate endpoints
    cands = client.get("/candidates")
    assert cands.status_code == 200
    assert len(cands.json()) == 2

    cand_detail = client.get(f"/candidates/{cand_id}")
    assert cand_detail.status_code == 200
    assert cand_detail.json()["id"] == cand_id

    missing_cand = client.get("/candidates/non-existent-id")
    assert missing_cand.status_code == 404

    # 5. Screening analyze & results
    analyze_res = client.post(
        "/screening/analyze",
        json={"job_id": job_id, "candidate_id": cand_id},
    )
    assert analyze_res.status_code == 201
    screening_id = analyze_res.json()["id"]
    assert analyze_res.json()["overall_score"] == 88.5

    result_res = client.get(f"/screening/results/{screening_id}")
    assert result_res.status_code == 200
    assert result_res.json()["ai_recommendation"] == "strong_match"


def test_bulk_screen_all_batch_status_and_compare(client: TestClient):
    # 1. Create job
    job_res = client.post(
        "/jobs",
        json={
            "title": "Full-Stack AI Engineer",
            "description": "Build React + FastAPI + Gemini screening systems.",
            "required_skills": ["Python", "FastAPI", "React"],
            "min_experience_years": 2,
        },
    )
    job_id = job_res.json()["id"]

    # 2. Upload two resumes
    pdf_bytes = _make_pdf_bytes("Alice\nPython FastAPI React developer with 4 years experience")
    c1 = client.post(
        "/resumes/upload",
        files={"file": ("alice.pdf", pdf_bytes, "application/pdf")},
    ).json()["candidate"]["id"]

    docx_bytes = _make_docx_bytes("Bob\nJunior Python developer")
    c2 = client.post(
        "/resumes/upload",
        files={
            "file": (
                "bob.docx",
                docx_bytes,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    ).json()["candidate"]["id"]

    # 3. Bulk screen all candidates
    bulk_res = client.post(
        "/api/v1/screenings/bulk-all",
        json={"job_id": job_id},
    )
    assert bulk_res.status_code == 202
    bulk_data = bulk_res.json()
    assert bulk_data["total_eligible"] == 2
    assert bulk_data["queued"] == 2
    assert bulk_data["skipped_already_screened"] == 0
    assert len(bulk_data["screening_ids"]) == 2

    # 4. Calling bulk-all again immediately skips already-screened candidates
    bulk_again = client.post(
        "/api/v1/screenings/bulk-all",
        json={"job_id": job_id},
    )
    assert bulk_again.status_code == 202
    assert bulk_again.json()["queued"] == 0
    assert bulk_again.json()["skipped_already_screened"] == 2

    # 5. Batch status check
    status_res = client.post(
        "/api/v1/screenings/batch-status",
        json={"screening_ids": bulk_data["screening_ids"]},
    )
    assert status_res.status_code == 200
    assert status_res.json()["total"] == 2
    assert status_res.json()["completed"] == 2
    assert status_res.json()["pending"] == 0
    assert status_res.json()["failed"] == 0

    # 6. Compare candidates
    cmp_res = client.post(
        "/api/v1/screenings/compare",
        json={"job_id": job_id, "candidate_ids": [c1, c2]},
    )
    assert cmp_res.status_code == 200
    compared = cmp_res.json()
    assert len(compared) == 2
    for row in compared:
        assert "selection_reasons" in row
        assert "rejection_reasons" in row
        assert "projects_and_achievements" in row
        assert len(row["selection_reasons"]) >= 1
        assert len(row["rejection_reasons"]) >= 1
