
import os
import re
import uuid
import sqlite3
from datetime import timedelta

from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from dotenv import load_dotenv

from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename

from flask_jwt_extended import (
    JWTManager,
    create_access_token,
    jwt_required,
    get_jwt_identity
)

# Gemini integration
from google import genai

# RAG integration
from rag.vector_store import (
    initialize_vector_store,
    index_brochures,
    search_brochures
)


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

load_dotenv()

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE = os.path.join(BASE_DIR, "hyundai.db")
UPLOAD_FOLDER = os.path.join(BASE_DIR, "uploads")

os.makedirs(UPLOAD_FOLDER, exist_ok=True)

app = Flask(__name__)

CORS(
    app,
    resources={r"/*": {"origins": "*"}},
    allow_headers=["Content-Type", "Authorization"],
    methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"]
)

app.config["JWT_SECRET_KEY"] = os.getenv(
    "JWT_SECRET_KEY",
    "change-this-secret-key-before-deployment"
)

app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(hours=24)

jwt = JWTManager(app)

ALLOWED_EXTENSIONS = {
    "pdf", "doc", "docx", "txt",
    "png", "jpg", "jpeg",
    "csv", "xlsx", "ppt", "pptx"
}

MAX_FILE_SIZE = 10 * 1024 * 1024

app.config["MAX_CONTENT_LENGTH"] = MAX_FILE_SIZE


# --------------------------------------------------
# DATABASE CONNECTION
# --------------------------------------------------

def get_db():
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def init_db():
    connection = get_db()
    cursor = connection.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS chats (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT DEFAULT 'New Chat',
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
                ON DELETE CASCADE
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            chat_id INTEGER NOT NULL,
            sender TEXT NOT NULL,
            message TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(chat_id) REFERENCES chats(id)
                ON DELETE CASCADE
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS feedback (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            message_id INTEGER NOT NULL UNIQUE,
            user_id INTEGER NOT NULL,
            rating TEXT NOT NULL CHECK(rating IN ('like', 'dislike')),
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(message_id) REFERENCES messages(id)
                ON DELETE CASCADE,
            FOREIGN KEY(user_id) REFERENCES users(id)
                ON DELETE CASCADE
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            filename TEXT NOT NULL,
            stored_filename TEXT NOT NULL,
            file_type TEXT,
            file_size INTEGER,
            uploaded_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
                ON DELETE CASCADE
        )
    """)

    connection.commit()
    connection.close()


# --------------------------------------------------
# HELPER FUNCTIONS
# --------------------------------------------------

def current_user_id():
    return int(get_jwt_identity())


def allowed_file(filename):
    return (
        "." in filename and
        filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS
    )


def save_message(chat_id, sender, message):
    connection = get_db()
    cursor = connection.cursor()

    cursor.execute("""
        INSERT INTO messages (chat_id, sender, message)
        VALUES (?, ?, ?)
    """, (chat_id, sender, message))

    message_id = cursor.lastrowid

    connection.commit()
    connection.close()

    return message_id


# --------------------------------------------------
# GEMINI + RAG AI RESPONSE
# --------------------------------------------------

def get_ai_response(question):
    """
    Retrieves relevant information from Hyundai brochures
    and generates an answer using Gemini.
    """

    try:
        api_key = os.getenv("GEMINI_API_KEY")

        if not api_key:
            raise ValueError(
                "GEMINI_API_KEY is missing in the .env file."
            )

        # Retrieve relevant brochure information
        matches = search_brochures(question, top_k=5)

        if not matches:
            return (
                "I couldn't find relevant information in the "
                "available Hyundai brochures. Please try another question.",
                []
            )

        context_parts = []
        sources = []

        for item in matches:
            context_parts.append(
                f"Source: {item['source']}\n"
                f"Page: {item['page']}\n"
                f"Content: {item['text']}"
            )

            source = {
                "filename": item["source"],
                "page": item["page"]
            }

            if source not in sources:
                sources.append(source)

        context = "\n\n".join(context_parts)

        prompt = f"""
You are Hyundai AI Assistant.

Answer the user's question using ONLY the provided
Hyundai brochure information.

IMPORTANT RULES:
1. Use the supplied brochure context as your main source.
2. Do not invent vehicle specifications, features or prices.
3. If information is unavailable in the context, clearly say so.
4. Give simple, clear and helpful answers.
5. Use bullet points when explaining multiple features.
6. If comparing vehicles, compare only the information available.
7. Do not claim that a feature is available unless the context supports it.

HYUNDAI BROCHURE INFORMATION:

{context}

USER QUESTION:

{question}

ANSWER:
"""

        client = genai.Client(api_key=api_key)

        response = client.models.generate_content(
            model=os.getenv(
                "GEMINI_MODEL",
                "gemini-2.5-flash"
            ),
            contents=prompt
        )

        answer = getattr(response, "text", None)

        if not answer:
            raise ValueError("Gemini returned an empty response.")

        return answer.strip(), sources

    except Exception as error:
        print("Gemini/RAG error:", error)

        return (
            "Sorry, I couldn't generate an answer right now. "
            "Please check the backend configuration and try again.",
            []
        )


# --------------------------------------------------
# HOME ROUTE
# --------------------------------------------------

@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "message": "Hyundai AI Assistant is running!",
        "rag": True
    })


# --------------------------------------------------
# REGISTRATION
# --------------------------------------------------

@app.route("/auth/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not name or not email or not password:
        return jsonify({
            "error": "Name, email and password are required."
        }), 400

    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        return jsonify({"error": "Enter a valid email address."}), 400

    if len(password) < 6:
        return jsonify({
            "error": "Password must contain at least 6 characters."
        }), 400

    connection = get_db()

    try:
        cursor = connection.cursor()

        cursor.execute("""
            INSERT INTO users (name, email, password)
            VALUES (?, ?, ?)
        """, (
            name,
            email,
            generate_password_hash(password)
        ))

        user_id = cursor.lastrowid
        connection.commit()

        token = create_access_token(identity=str(user_id))

        return jsonify({
            "message": "Registration successful.",
            "token": token,
            "access_token": token,
            "user": {
                "id": user_id,
                "name": name,
                "email": email
            }
        }), 201

    except sqlite3.IntegrityError:
        return jsonify({
            "error": "This email is already registered."
        }), 409

    finally:
        connection.close()


# --------------------------------------------------
# LOGIN
# --------------------------------------------------

@app.route("/auth/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not email or not password:
        return jsonify({
            "error": "Email and password are required."
        }), 400

    connection = get_db()
    cursor = connection.cursor()

    cursor.execute(
        "SELECT * FROM users WHERE email = ?",
        (email,)
    )

    user = cursor.fetchone()
    connection.close()

    if not user or not check_password_hash(
        user["password"], password
    ):
        return jsonify({
            "error": "Invalid email or password."
        }), 401

    token = create_access_token(identity=str(user["id"]))

    return jsonify({
        "message": "Login successful.",
        "token": token,
        "access_token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"]
        }
    }), 200


# --------------------------------------------------
# CURRENT USER
# --------------------------------------------------

@app.route("/auth/me", methods=["GET"])
@jwt_required()
def get_current_user():
    connection = get_db()
    cursor = connection.cursor()

    cursor.execute(
        "SELECT id, name, email FROM users WHERE id = ?",
        (current_user_id(),)
    )

    user = cursor.fetchone()
    connection.close()

    if not user:
        return jsonify({"error": "User not found."}), 404

    return jsonify({"user": dict(user)}), 200


# --------------------------------------------------
# UPDATE USER PROFILE
# --------------------------------------------------

@app.route("/auth/profile", methods=["PUT"])
@jwt_required()
def update_profile():
    data = request.get_json(silent=True) or {}

    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()

    if not name or not email:
        return jsonify({
            "error": "Name and email are required."
        }), 400

    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
        return jsonify({
            "error": "Enter a valid email address."
        }), 400

    connection = get_db()
    cursor = connection.cursor()

    try:
        cursor.execute("""
            UPDATE users
            SET name = ?, email = ?
            WHERE id = ?
        """, (name, email, current_user_id()))

        if cursor.rowcount == 0:
            return jsonify({
                "error": "User not found."
            }), 404

        connection.commit()

        return jsonify({
            "message": "Profile updated successfully.",
            "user": {
                "id": current_user_id(),
                "name": name,
                "email": email
            }
        }), 200

    except sqlite3.IntegrityError:
        return jsonify({
            "error": "This email is already registered."
        }), 409

    finally:
        connection.close()


# --------------------------------------------------
# CREATE AND LIST CHATS
# --------------------------------------------------

@app.route("/chats", methods=["GET", "POST"])
@jwt_required()
def chats():
    user_id = current_user_id()
    connection = get_db()
    cursor = connection.cursor()

    if request.method == "POST":
        data = request.get_json(silent=True) or {}
        title = data.get("title", "New Chat")

        cursor.execute("""
            INSERT INTO chats (user_id, title)
            VALUES (?, ?)
        """, (user_id, title))

        chat_id = cursor.lastrowid
        connection.commit()
        connection.close()

        return jsonify({
            "message": "Chat created.",
            "chat_id": chat_id,
            "id": chat_id,
            "title": title
        }), 201

    cursor.execute("""
        SELECT id, id AS chat_id, title, created_at
        FROM chats
        WHERE user_id = ?
        ORDER BY id DESC
    """, (user_id,))

    result = [dict(row) for row in cursor.fetchall()]
    connection.close()

    return jsonify({"chats": result}), 200


# --------------------------------------------------
# CHAT HISTORY
# --------------------------------------------------

@app.route("/chats/<int:chat_id>/messages", methods=["GET"])
@jwt_required()
def get_chat_messages(chat_id):
    connection = get_db()
    cursor = connection.cursor()

    cursor.execute("""
        SELECT
            m.id,
            m.id AS message_id,
            m.chat_id,
            m.sender,
            m.message,
            m.created_at,
            f.rating
        FROM messages m
        JOIN chats c ON m.chat_id = c.id
        LEFT JOIN feedback f ON f.message_id = m.id
        WHERE c.id = ? AND c.user_id = ?
        ORDER BY m.id ASC
    """, (chat_id, current_user_id()))

    rows = cursor.fetchall()
    connection.close()

    result = []

    for row in rows:
        result.append({
            "id": row["id"],
            "message_id": row["id"],
            "chat_id": row["chat_id"],
            "sender": row["sender"],
            "message": row["message"],
            "created_at": row["created_at"],
            "feedback": row["rating"],
            "rating": row["rating"]
        })

    return jsonify({"messages": result}), 200


# --------------------------------------------------
# DELETE CHAT
# --------------------------------------------------

@app.route("/chats/<int:chat_id>", methods=["DELETE"])
@jwt_required()
def delete_chat(chat_id):
    connection = get_db()
    cursor = connection.cursor()

    cursor.execute("""
        DELETE FROM chats
        WHERE id = ? AND user_id = ?
    """, (chat_id, current_user_id()))

    deleted = cursor.rowcount
    connection.commit()
    connection.close()

    if deleted == 0:
        return jsonify({"error": "Chat not found."}), 404

    return jsonify({"message": "Chat deleted successfully."}), 200


# --------------------------------------------------
# CHAT API - GEMINI + RAG
# --------------------------------------------------

@app.route("/chat", methods=["POST"])
@jwt_required()
def chat():
    data = request.get_json(silent=True) or {}

    question = data.get("message", "").strip()
    chat_id = data.get("chat_id")

    if not question:
        return jsonify({"error": "Message is required."}), 400

    connection = get_db()
    cursor = connection.cursor()

    if chat_id:
        try:
            chat_id = int(chat_id)
        except (ValueError, TypeError):
            connection.close()
            return jsonify({"error": "Invalid chat ID."}), 400

        cursor.execute("""
            SELECT id FROM chats
            WHERE id = ? AND user_id = ?
        """, (chat_id, current_user_id()))

        existing_chat = cursor.fetchone()

        if not existing_chat:
            connection.close()
            return jsonify({"error": "Chat not found."}), 404

    else:
        title = question[:50]

        cursor.execute("""
            INSERT INTO chats (user_id, title)
            VALUES (?, ?)
        """, (current_user_id(), title))

        chat_id = cursor.lastrowid

    connection.commit()
    connection.close()

    user_message_id = save_message(
        chat_id,
        "user",
        question
    )

    # Generate answer and retrieve brochure sources
    answer, sources = get_ai_response(question)

    assistant_message_id = save_message(
        chat_id,
        "bot",
        answer
    )

    return jsonify({
        "chat_id": chat_id,
        "response": answer,
        "message_id": assistant_message_id,
        "user_message_id": user_message_id,
        "rag_used": bool(sources),
        "sources": sources
    }), 200


# --------------------------------------------------
# CUSTOMER FEEDBACK - LIKE / DISLIKE
# --------------------------------------------------

@app.route("/feedback", methods=["POST"])
@jwt_required()
def submit_feedback():
    data = request.get_json(silent=True) or {}

    message_id = data.get("message_id")
    rating = data.get("rating")

    if message_id is None or rating is None:
        return jsonify({
            "error": "Message ID and rating are required."
        }), 400

    try:
        message_id = int(message_id)
    except (ValueError, TypeError):
        return jsonify({
            "error": "Invalid message ID."
        }), 400

    if message_id <= 0:
        return jsonify({
            "error": "Invalid message ID."
        }), 400

    rating = str(rating).lower().strip()

    if rating not in ["like", "dislike"]:
        return jsonify({
            "error": "Rating must be like or dislike."
        }), 400

    connection = get_db()
    cursor = connection.cursor()

    cursor.execute("""
        SELECT m.id
        FROM messages m
        JOIN chats c ON m.chat_id = c.id
        WHERE m.id = ?
        AND m.sender = 'bot'
        AND c.user_id = ?
    """, (message_id, current_user_id()))

    message = cursor.fetchone()

    if not message:
        connection.close()
        return jsonify({
            "error": "Assistant message not found."
        }), 404

    cursor.execute("""
        INSERT INTO feedback (message_id, user_id, rating)
        VALUES (?, ?, ?)
        ON CONFLICT(message_id)
        DO UPDATE SET
            rating = excluded.rating,
            user_id = excluded.user_id,
            created_at = CURRENT_TIMESTAMP
    """, (
        message_id,
        current_user_id(),
        rating
    ))

    connection.commit()
    connection.close()

    return jsonify({
        "message": "Feedback saved successfully.",
        "message_id": message_id,
        "rating": rating
    }), 200


# --------------------------------------------------
# DOCUMENT UPLOAD
# --------------------------------------------------

@app.route("/documents", methods=["GET", "POST"])
@jwt_required()
def documents():
    user_id = current_user_id()

    if request.method == "POST":
        if "file" not in request.files:
            return jsonify({"error": "No file selected."}), 400

        file = request.files["file"]

        if not file or not file.filename:
            return jsonify({"error": "Invalid file."}), 400

        if not allowed_file(file.filename):
            return jsonify({
                "error": "File type is not allowed."
            }), 400

        original_filename = secure_filename(file.filename)
        extension = original_filename.rsplit(".", 1)[1].lower()

        stored_filename = f"{uuid.uuid4().hex}.{extension}"
        file_path = os.path.join(UPLOAD_FOLDER, stored_filename)

        file.save(file_path)
        file_size = os.path.getsize(file_path)

        connection = get_db()
        cursor = connection.cursor()

        cursor.execute("""
            INSERT INTO documents (
                user_id,
                filename,
                stored_filename,
                file_type,
                file_size
            )
            VALUES (?, ?, ?, ?, ?)
        """, (
            user_id,
            original_filename,
            stored_filename,
            extension,
            file_size
        ))

        document_id = cursor.lastrowid
        connection.commit()
        connection.close()

        return jsonify({
            "message": "Document uploaded successfully.",
            "id": document_id,
            "document_id": document_id,
            "filename": original_filename
        }), 201

    connection = get_db()
    cursor = connection.cursor()

    cursor.execute("""
        SELECT
            id,
            id AS document_id,
            filename,
            file_type,
            file_size,
            uploaded_at
        FROM documents
        WHERE user_id = ?
        ORDER BY id DESC
    """, (user_id,))

    result = [dict(row) for row in cursor.fetchall()]
    connection.close()

    return jsonify({"documents": result}), 200


# --------------------------------------------------
# DOWNLOAD DOCUMENT
# --------------------------------------------------

@app.route("/documents/<int:document_id>/download", methods=["GET"])
@jwt_required()
def download_document(document_id):
    connection = get_db()
    cursor = connection.cursor()

    cursor.execute("""
        SELECT filename, stored_filename
        FROM documents
        WHERE id = ? AND user_id = ?
    """, (document_id, current_user_id()))

    document = cursor.fetchone()
    connection.close()

    if not document:
        return jsonify({"error": "Document not found."}), 404

    file_path = os.path.join(
        UPLOAD_FOLDER,
        document["stored_filename"]
    )

    if not os.path.exists(file_path):
        return jsonify({"error": "File not found on server."}), 404

    return send_file(
        file_path,
        as_attachment=True,
        download_name=document["filename"]
    )


# --------------------------------------------------
# DELETE DOCUMENT
# --------------------------------------------------

@app.route("/documents/<int:document_id>", methods=["DELETE"])
@jwt_required()
def delete_document(document_id):
    connection = get_db()
    cursor = connection.cursor()

    cursor.execute("""
        SELECT stored_filename
        FROM documents
        WHERE id = ? AND user_id = ?
    """, (document_id, current_user_id()))

    document = cursor.fetchone()

    if not document:
        connection.close()
        return jsonify({"error": "Document not found."}), 404

    file_path = os.path.join(
        UPLOAD_FOLDER,
        document["stored_filename"]
    )

    if os.path.exists(file_path):
        os.remove(file_path)

    cursor.execute("""
        DELETE FROM documents
        WHERE id = ? AND user_id = ?
    """, (document_id, current_user_id()))

    connection.commit()
    connection.close()

    return jsonify({
        "message": "Document deleted successfully."
    }), 200


# --------------------------------------------------
# ERROR HANDLERS
# --------------------------------------------------

@app.errorhandler(413)
def file_too_large(error):
    return jsonify({
        "error": "File size exceeds the 10 MB limit."
    }), 413


@app.errorhandler(404)
def not_found(error):
    return jsonify({"error": "API endpoint not found."}), 404


@app.errorhandler(500)
def internal_error(error):
    return jsonify({"error": "Internal server error."}), 500


# --------------------------------------------------
# START SERVER
# --------------------------------------------------

init_db()

if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )
# --------------------------------------------------
# START SERVER
# --------------------------------------------------

