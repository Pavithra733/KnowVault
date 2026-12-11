
import json
from pathlib import Path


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


@require_GET
@ensure_csrf_cookie
def api_csrf_token(request):
    """
    Provide a CSRF token for React POST requests.
    """
    return JsonResponse({
        "csrfToken": get_token(request)
    })


@require_GET
def api_documents(request):
    """
    Return all uploaded documents as JSON.
    """
    documents = Document.objects.order_by("-uploaded_at")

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


@require_POST
def api_ask(request):
    """
    Receive a document from React, save it,
    extract its text, generate embeddings and summary.
   """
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
        result = answer_question(question.strip())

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


@require_POST
def api_upload_document(request):
    """
    Receive a document from React, save it,
    extract its text, and generate embeddings.
    """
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
        title=title,
        file=uploaded_file
    )

    try:
        document.extracted_text = extract_text(document.file.path)

        if not document.extracted_text.strip():
            raise ValueError("No readable text found in the document.")

        document.save(update_fields=["extracted_text"])

        generate_document_embeddings(document)

        # Generate and save document summary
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

        # Remove the partially processed document and uploaded file.
        document.delete()

        return JsonResponse({
            "error": (
                "The document was saved, but text extraction "
                "or semantic indexing failed. Please check "
                "the Django server terminal."
            )
        }, status=500)


@require_POST
def api_delete_document(request, document_id):
    """
    Delete a document and its uploaded file.
    """
    document = get_object_or_404(Document, id=document_id)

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
