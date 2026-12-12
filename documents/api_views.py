
import json
from pathlib import Path
from functools import wraps

from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.shortcuts import get_object_or_404
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from .models import Document
from documents.utils.embedding_utils import (
    answer_question,
    generate_document_embeddings,
)
from documents.utils.text_extractor import extract_text
from documents.utils.summarizer import generate_summary


# Check whether a user is logged in before allowing access to an API.
def api_login_required(view_func):
    @wraps(view_func)
    def wrapper(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse({
                "error": "Please log in to continue."
            }, status=401)

        return view_func(request, *args, **kwargs)

    return wrapper


# Get CSRF token for React.
@require_GET
@ensure_csrf_cookie
def api_csrf_token(request):
    return JsonResponse({
        "csrfToken": get_token(request)
    })


# Create a new account.
@require_POST
def api_signup(request):
    try:
        data = json.loads(request.body)

        username = data.get("username", "").strip()
        email = data.get("email", "").strip()
        password = data.get("password", "")

        if not username or not email or not password:
            return JsonResponse({
                "error": "Please fill in all fields."
            }, status=400)

        if User.objects.filter(username__iexact=username).exists():
            return JsonResponse({
                "error": "This username is already taken."
            }, status=400)

        if User.objects.filter(email__iexact=email).exists():
            return JsonResponse({
                "error": "An account with this email already exists."
            }, status=400)

        user = User(username=username, email=email)

        try:
            validate_password(password, user=user)
        except ValidationError as error:
            return JsonResponse({
                "error": list(error.messages)
            }, status=400)

        user.set_password(password)
        user.save()

        login(request, user)

        return JsonResponse({
            "message": "Account created successfully!",
            "user": {
                "username": user.username,
                "email": user.email,
            }
        }, status=201)

    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({
            "error": "Invalid JSON request."
        }, status=400)


# Log in an existing user.
@require_POST
def api_login(request):
    try:
        data = json.loads(request.body)

        username = data.get("username", "").strip()
        password = data.get("password", "")

        if not username or not password:
            return JsonResponse({
                "error": "Please enter your username and password."
            }, status=400)

        user = authenticate(
            request,
            username=username,
            password=password
        )

        if user is None:
            return JsonResponse({
                "error": "Invalid username or password."
            }, status=401)

        login(request, user)

        return JsonResponse({
            "message": "Login successful!",
            "user": {
                "username": user.username,
                "email": user.email,
            }
        })

    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({
            "error": "Invalid JSON request."
        }, status=400)


# Log out the current user.
@require_POST
def api_logout(request):
    logout(request)

    return JsonResponse({
        "message": "Logged out successfully!"
    })


# Check whether the current user is logged in.
@require_GET
def api_auth_me(request):
    if not request.user.is_authenticated:
        return JsonResponse({
            "authenticated": False
        })

    return JsonResponse({
        "authenticated": True,
        "user": {
            "username": request.user.username,
            "email": request.user.email,
        }
    })


# Return only the logged-in user's documents.
@require_GET
@api_login_required
def api_documents(request):
    documents = Document.objects.filter(
        owner=request.user
    ).order_by("-uploaded_at")

    document_list = []

    for document in documents:
        document_list.append({
            "id": document.id,
            "title": document.title,
            "fileUrl": document.file.url if document.file else None,
            "uploadedAt": document.uploaded_at.isoformat(),
            "hasSummary": bool(document.summary),
            "summary": document.summary,
        })

    return JsonResponse({
        "documents": document_list
    })


# Ask questions using only the logged-in user's documents.
@require_POST
@api_login_required
def api_ask(request):
    try:
        data = json.loads(request.body)

    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({
            "error": "Invalid JSON request."
        }, status=400)

    question = data.get("question", "")

    if not isinstance(question, str) or not question.strip():
        return JsonResponse({
            "error": "Please enter a question."
        }, status=400)

    try:
        result = answer_question(
            question.strip(),
            user=request.user
        )

        sources = []

        for source in result["sources"]:
            document = source["document"]

            sources.append({
                "rank": source["rank"],
                "documentId": document.id,
                "documentTitle": document.title,
                "fileUrl": document.file.url if document.file else None,
                "content": source["content"],
                "score": source["score"],
            })

        return JsonResponse({
            "question": question.strip(),
            "answer": result["answer"],
            "sources": sources,
        })

    except Exception as error:
        print("React AI API error:", error)

        return JsonResponse({
            "error": "Unable to generate an answer. Please try again."
        }, status=502)


# Upload a document for the logged-in user.
@require_POST
@api_login_required
def api_upload_document(request):
    uploaded_file = request.FILES.get("file")

    if not uploaded_file:
        return JsonResponse({
            "error": "Please select a file to upload."
        }, status=400)

    if not uploaded_file.name.lower().endswith((".pdf", ".txt")):
        return JsonResponse({
            "error": "Only PDF and TXT files are allowed."
        }, status=400)

    if uploaded_file.size > 5 * 1024 * 1024:
        return JsonResponse({
            "error": "File size must be 5 MB or less."
        }, status=400)

    title = Path(uploaded_file.name).stem

    document = Document.objects.create(
        owner=request.user,
        title=title,
        file=uploaded_file
    )

    try:
        # Open the stored file from Supabase-compatible storage.
        document.file.open("rb")

        try:
            document.extracted_text = extract_text(document.file)
        finally:
            document.file.close()

        if not document.extracted_text.strip():
            raise ValueError("No readable text found in the document.")

        document.save(update_fields=["extracted_text"])

        generate_document_embeddings(document)

        document.summary = generate_summary(document.extracted_text)
        document.save(update_fields=["summary"])

        return JsonResponse({
            "message": "Document uploaded and processed successfully!",
            "document": {
                "id": document.id,
                "title": document.title,
                "fileUrl": document.file.url,
                "uploadedAt": document.uploaded_at.isoformat(),
                "hasSummary": bool(document.summary),
                "summary": document.summary,
            }
        }, status=201)

    except Exception as error:
        print("Document processing error:", error)

        # Remove the uploaded file and its database record if processing fails.
        try:
            if document.file:
                document.file.delete(save=False)
        except Exception as storage_error:
            print("Uploaded file cleanup error:", storage_error)

        document.delete()

        return JsonResponse({
            "error": (
                "The document could not be processed. "
                "Please check the Django server terminal."
            )
        }, status=500)


# Delete only a document owned by the logged-in user.
@require_POST
@api_login_required
def api_delete_document(request, document_id):
    document = get_object_or_404(
        Document,
        id=document_id,
        owner=request.user
    )

    try:
        if document.file:
            document.file.delete(save=False)

        document.delete()

        return JsonResponse({
            "message": "Document deleted successfully!"
        })

    except Exception as error:
        print("Document deletion error:", error)

        return JsonResponse({
            "error": "Unable to delete the document."
        }, status=500)
