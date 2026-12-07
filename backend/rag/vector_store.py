
import os
import uuid
import pymupdf
import chromadb
from sentence_transformers import SentenceTransformer

# --------------------------------------------------
# PATH CONFIGURATION
# --------------------------------------------------

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

BROCHURES_FOLDER = os.path.join(BASE_DIR, "brochures")
VECTOR_DB_FOLDER = os.path.join(BASE_DIR, "vector_db")

os.makedirs(BROCHURES_FOLDER, exist_ok=True)
os.makedirs(VECTOR_DB_FOLDER, exist_ok=True)

# --------------------------------------------------
# MODEL CONFIGURATION
# --------------------------------------------------

MODEL_NAME = "all-MiniLM-L6-v2"
COLLECTION_NAME = "hyundai_brochures"

CHUNK_SIZE = 1000
CHUNK_OVERLAP = 200

embedding_model = None
chroma_client = None
collection = None


# --------------------------------------------------
# LOAD EMBEDDING MODEL
# --------------------------------------------------

def get_embedding_model():
    global embedding_model

    if embedding_model is None:
        print("Loading embedding model...")
        embedding_model = SentenceTransformer(MODEL_NAME)
        print("Embedding model loaded successfully.")

    return embedding_model


# --------------------------------------------------
# INITIALIZE VECTOR DATABASE
# --------------------------------------------------

def initialize_vector_store():
    global chroma_client, collection

    if collection is None:
        chroma_client = chromadb.PersistentClient(
            path=VECTOR_DB_FOLDER
        )

        collection = chroma_client.get_or_create_collection(
            name=COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"}
        )

    return collection


# --------------------------------------------------
# SPLIT TEXT INTO CHUNKS
# --------------------------------------------------

def split_text(text):
    chunks = []

    text = " ".join(text.split())

    start = 0

    while start < len(text):
        end = start + CHUNK_SIZE

        chunk = text[start:end].strip()

        if chunk:
            chunks.append(chunk)

        start += CHUNK_SIZE - CHUNK_OVERLAP

    return chunks


# --------------------------------------------------
# EXTRACT PDF TEXT
# --------------------------------------------------

def extract_pdf_text(pdf_path):
    extracted_pages = []

    document = pymupdf.open(pdf_path)

    try:
        for page_number, page in enumerate(document, start=1):
            page_text = page.get_text("text").strip()

            if page_text:
                extracted_pages.append({
                    "page": page_number,
                    "text": page_text
                })
    finally:
        document.close()

    return extracted_pages


# --------------------------------------------------
# INDEX ONE PDF
# --------------------------------------------------

def index_single_pdf(pdf_path):
    filename = os.path.basename(pdf_path)

    print(f"\nProcessing: {filename}")

    pages = extract_pdf_text(pdf_path)

    if not pages:
        print("No readable text found in this PDF.")
        return 0

    documents = []
    metadatas = []
    ids = []

    for page_data in pages:
        chunks = split_text(page_data["text"])

        for chunk in chunks:
            documents.append(chunk)

            metadatas.append({
                "source": filename,
                "page": int(page_data["page"])
            })

            ids.append(str(uuid.uuid4()))

    if not documents:
        return 0

    model = get_embedding_model()

    embeddings = model.encode(
        documents,
        convert_to_numpy=True,
        show_progress_bar=True
    )

    db = initialize_vector_store()

    # Remove previous content for this brochure
    try:
        db.delete(where={"source": filename})
    except Exception:
        pass

    db.add(
        ids=ids,
        documents=documents,
        metadatas=metadatas,
        embeddings=embeddings.tolist()
    )

    print(f"Indexed {len(documents)} chunks from {filename}")

    return len(documents)


# --------------------------------------------------
# INDEX ALL HYUNDAI BROCHURES
# --------------------------------------------------

def index_brochures():
    initialize_vector_store()

    pdf_files = [
        filename
        for filename in os.listdir(BROCHURES_FOLDER)
        if filename.lower().endswith(".pdf")
    ]

    if not pdf_files:
        print("No PDF brochures found.")
        print(f"Add PDF brochures to: {BROCHURES_FOLDER}")
        return 0

    total_chunks = 0

    for filename in pdf_files:
        pdf_path = os.path.join(BROCHURES_FOLDER, filename)

        try:
            total_chunks += index_single_pdf(pdf_path)
        except Exception as error:
            print(f"Error processing {filename}: {error}")

    return total_chunks


# --------------------------------------------------
# SEARCH BROCHURES
# --------------------------------------------------

def search_brochures(question, top_k=5):
    db = initialize_vector_store()

    total_documents = db.count()

    if total_documents == 0:
        return []

    model = get_embedding_model()

    question_embedding = model.encode(
        [question],
        convert_to_numpy=True
    )

    results = db.query(
        query_embeddings=question_embedding.tolist(),
        n_results=min(top_k, total_documents),
        include=["documents", "metadatas", "distances"]
    )

    matches = []

    documents = results.get("documents", [[]])[0]
    metadatas = results.get("metadatas", [[]])[0]

    for document, metadata in zip(documents, metadatas):
        matches.append({
            "text": document,
            "source": metadata.get("source", "Unknown"),
            "page": metadata.get("page", 0)
        })

    return matches


