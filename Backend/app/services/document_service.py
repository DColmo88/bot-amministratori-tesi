import io
import logging

from pypdf import PdfReader
from docx import Document

logger = logging.getLogger(__name__)

SUPPORTED_MIMETYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_TEXT_CHARS = 60_000  # ~15k token, sicuro entro il context di GPT-4o


def validate_file(content_type: str, size: int) -> None:
    """Valida tipo MIME e dimensione del file. Lancia ValueError se non valido."""
    if content_type not in SUPPORTED_MIMETYPES:
        raise ValueError("Formato non supportato. Caricare un file PDF o DOCX.")
    if size > MAX_FILE_SIZE_BYTES:
        raise ValueError("File troppo grande. Dimensione massima: 10 MB.")


def _extract_pdf(file_bytes: bytes) -> str:
    """Estrae testo da un PDF."""
    reader = PdfReader(io.BytesIO(file_bytes))
    pages = []
    for page in reader.pages:
        text = page.extract_text()
        if text:
            pages.append(text)
    return "\n\n".join(pages)


def _extract_docx(file_bytes: bytes) -> str:
    """Estrae testo da un DOCX."""
    doc = Document(io.BytesIO(file_bytes))
    paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
    return "\n\n".join(paragraphs)


def extract_text(file_bytes: bytes, content_type: str) -> str:
    """
    Estrae testo da file PDF o DOCX.
    Tronca a MAX_TEXT_CHARS se il documento e' troppo lungo.
    """
    if content_type == "application/pdf":
        text = _extract_pdf(file_bytes)
    else:
        text = _extract_docx(file_bytes)

    text = text.strip()

    if len(text) > MAX_TEXT_CHARS:
        text = text[:MAX_TEXT_CHARS] + "\n\n[...testo troncato...]"

    return text
