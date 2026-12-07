import pymupdf
import os

def extract_pdf_text(pdf_path):
    extracted_pages = []

    if not os.path.exists(pdf_path):
        raise FileNotFoundError(f"PDF not found: {pdf_path}")

    document = pymupdf.open(pdf_path)

    try:
        for page_number, page in enumerate(document, start=1):
            text = page.get_text("text").strip()

            if text:
                extracted_pages.append({
                    "page": page_number,
                    "text": text
                })
    finally:
        document.close()

    return extracted_pages


def chunk_text(extracted_pages, chunk_size=1000, overlap=200):
    if chunk_size <= 0:
        raise ValueError("chunk_size must be positive")

    if overlap < 0 or overlap >= chunk_size:
        raise ValueError("overlap must be smaller than chunk_size")

    chunks = []

    for item in extracted_pages:
        text = item["text"]
        start = 0

        while start < len(text):
            end = min(start + chunk_size, len(text))
            chunk = text[start:end].strip()

            if chunk:
                chunks.append({
                    "page": item["page"],
                    "text": chunk
                })

            if end == len(text):
                break

            start = end - overlap

    return chunks