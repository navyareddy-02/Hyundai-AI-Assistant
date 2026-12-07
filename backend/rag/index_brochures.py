
from rag.vector_store import index_brochures

if __name__ == "__main__":
    print("=" * 50)
    print("HYUNDAI BROCHURE INDEXING")
    print("=" * 50)

    total = index_brochures()

    print()
    print(f"Successfully indexed {total} chunks.")
    print("Hyundai RAG indexing completed!")
