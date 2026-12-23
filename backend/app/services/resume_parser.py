import io
import re
import zipfile
import pymupdf
from docx import Document
from docx.opc.exceptions import PackageNotFoundError
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import SystemMessage, HumanMessage
from tenacity import retry, stop_after_attempt, wait_exponential

from app.core.config import get_settings
from app.core.logging import logger
from app.schemas.candidate import ParsedResumeProfile


class ResumeExtractionError(ValueError):
    """Raised when a resume file is corrupted, unreadable, or contains no text."""


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract and clean text from a PDF file using PyMuPDF."""
    if not file_bytes:
        raise ResumeExtractionError("PDF file is empty.")
    text_parts: list[str] = []
    try:
        with pymupdf.open(stream=file_bytes, filetype="pdf") as doc:
            if doc.page_count == 0:
                raise ResumeExtractionError("PDF contains zero pages.")
            for page in doc:
                page_text = page.get_text("text")
                if page_text:
                    text_parts.append(page_text)
    except ResumeExtractionError:
        raise
    except Exception as exc:
        logger.warning("Corrupted or unreadable PDF: %s", exc)
        raise ResumeExtractionError(f"Corrupted or unreadable PDF document: {exc}") from exc

    cleaned = _normalize_text("\n".join(text_parts))
    if not cleaned:
        raise ResumeExtractionError(
            "No extractable text found in PDF. Scanned image-only PDFs are not supported."
        )
    return cleaned


def extract_text_from_docx(file_bytes: bytes) -> str:
    """Extract and clean text from a DOCX file including paragraphs and tables."""
    if not file_bytes:
        raise ResumeExtractionError("DOCX file is empty.")
    try:
        doc = Document(io.BytesIO(file_bytes))
    except (PackageNotFoundError, zipfile.BadZipFile, Exception) as exc:
        logger.warning("Corrupted or unreadable DOCX: %s", exc)
        raise ResumeExtractionError(f"Corrupted or unreadable DOCX document: {exc}") from exc

    parts: list[str] = []
    for para in doc.paragraphs:
        if para.text.strip():
            parts.append(para.text.strip())

    for table in doc.tables:
        for row in table.rows:
            row_cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if row_cells:
                parts.append(" | ".join(row_cells))

    cleaned = _normalize_text("\n".join(parts))
    if not cleaned:
        raise ResumeExtractionError("No extractable text found in DOCX document.")
    return cleaned


def extract_resume_text(file_bytes: bytes, file_type: str) -> str:
    """Dispatch resume text extraction based on file type."""
    ext = file_type.lower().lstrip(".")
    if ext == "pdf":
        return extract_text_from_pdf(file_bytes)
    if ext == "docx":
        return extract_text_from_docx(file_bytes)
    raise ResumeExtractionError(f"Unsupported file type: {file_type}")


def _normalize_text(text: str) -> str:
    """Collapse excessive whitespace while preserving line breaks."""
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    cleaned = "\n".join(line for line in lines if line)
    return cleaned.strip()


@retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=8))
def parse_resume_with_gemini(raw_text: str, model_name: str | None = None) -> ParsedResumeProfile:
    """Use Google Gemini via LangChain structured output to parse raw resume text."""
    settings = get_settings()
    if not settings.GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is not configured in backend/.env")

    llm = ChatGoogleGenerativeAI(
        model=model_name or settings.DEFAULT_GEMINI_MODEL,
        google_api_key=settings.GEMINI_API_KEY,
        temperature=0.1,
    )
    structured_llm = llm.with_structured_output(ParsedResumeProfile)

    system_prompt = (
        "You are an expert technical recruiter and resume parser. "
        "Extract structured candidate information strictly from the provided resume text. "
        "Do NOT invent or infer unstated facts, emails, years of experience, or skills. "
        "If a field is missing, leave it empty or 0.0."
    )
    truncated_text = raw_text[:28000]
    result = structured_llm.invoke([
        SystemMessage(content=system_prompt),
        HumanMessage(content=f"Resume text:\n\n{truncated_text}"),
    ])
    return result
