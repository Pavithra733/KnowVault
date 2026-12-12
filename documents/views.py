
from django.shortcuts import render, redirect, get_object_or_404
from django.contrib import messages
from django.contrib.auth.decorators import login_required

from .models import Document

from documents.utils.text_extractor import extract_text
from documents.utils.summarizer import generate_summary
from documents.utils.embedding_utils import (
    semantic_search,
    generate_document_embeddings,
    answer_question,
)


@login_required
def home(request):
    search_query = request.GET.get("q", "").strip()
    search_type = request.GET.get("search_type", "keyword")

    ai_question = ""
    ai_answer = ""
    ai_sources = []

    if request.method == "POST":

        action = request.POST.get("action", "upload")

        if action == "ask_question":

            ai_question = request.POST.get("question", "").strip()

            if not ai_question:
                messages.error(request, "Please enter a question.")

            else:
                try:
                    result = answer_question(
                        ai_question,
                        user=request.user
                    )

                    ai_answer = result["answer"]
                    ai_sources = result["sources"]

                except Exception as error:
                    messages.error(
                        request,
                        "Unable to generate an answer. Please try again."
                    )
                    print("AI question answering error:", error)

        else:
            title = request.POST.get("title", "").strip()
            uploaded_file = request.FILES.get("file")

            if not title:
                messages.error(request, "Please enter a document title.")

            elif not uploaded_file:
                messages.error(request, "Please select a file to upload.")

            elif not uploaded_file.name.lower().endswith((".pdf", ".txt")):
                messages.error(request, "Only PDF and TXT files are allowed.")

            elif uploaded_file.size > 5 * 1024 * 1024:
                messages.error(request, "File size must be 5 MB or less.")

            else:
                document = Document.objects.create(
                    owner=request.user,
                    title=title,
                    file=uploaded_file
                )

                try:
                    document.file.open("rb")

                    try:
                        document.extracted_text = extract_text(document.file)
                    finally:
                        document.file.close()

                    document.save(update_fields=["extracted_text"])

                    generate_document_embeddings(document)

                    messages.success(
                        request,
                        "Document uploaded, text extracted, and semantic indexing completed!"
                    )

                except Exception as error:
                    print("Document processing error:", error)

                    try:
                        if document.file:
                            document.file.delete(save=False)
                    except Exception as storage_error:
                        print("File cleanup error:", storage_error)

                    document.delete()

                    messages.error(
                        request,
                        "Document processing failed. Please try again."
                    )

                return redirect("home")

    # Only show this user's documents.
    documents = Document.objects.filter(
        owner=request.user
    ).order_by("-uploaded_at")

    semantic_results = []

    if search_query:

        if search_type == "semantic":
            semantic_results = semantic_search(
                search_query,
                user=request.user
            )

        else:
            documents = documents.filter(
                extracted_text__icontains=search_query
            )

            for document in documents:
                text = document.extracted_text
                position = text.lower().find(search_query.lower())

                if position != -1:
                    start = max(0, position - 80)
                    end = min(
                        len(text),
                        position + len(search_query) + 120
                    )

                    document.search_snippet = text[start:end].replace(
                        "\n", " "
                    )

    return render(
        request,
        "documents/home.html",
        {
            "documents": documents,
            "search_query": search_query,
            "search_type": search_type,
            "semantic_results": semantic_results,
            "ai_question": ai_question,
            "ai_answer": ai_answer,
            "ai_sources": ai_sources,
        },
    )


@login_required
def delete_document(request, document_id):
    if request.method == "POST":
        document = get_object_or_404(
            Document,
            id=document_id,
            owner=request.user
        )

        if document.file:
            document.file.delete(save=False)

        document.delete()
        messages.success(request, "Document deleted successfully!")

    return redirect("home")


@login_required
def extract_document_text(request, document_id):
    document = get_object_or_404(
        Document,
        id=document_id,
        owner=request.user
    )

    try:
        document.file.open("rb")

        try:
            extracted_text = extract_text(document.file)
        finally:
            document.file.close()

        if not extracted_text.strip():
            extracted_text = "No readable text found in this document."

        document.extracted_text = extracted_text
        document.save(update_fields=["extracted_text"])

        generate_document_embeddings(document)

    except Exception as error:
        print("Text extraction error:", error)
        extracted_text = "Could not extract text from this document."

    return render(
        request,
        "documents/extracted_text.html",
        {
            "document": document,
            "extracted_text": extracted_text,
        },
    )


@login_required
def summarize_document(request, document_id):
    document = get_object_or_404(
        Document,
        id=document_id,
        owner=request.user
    )

    if request.method == "POST":
        if not document.extracted_text.strip():
            messages.error(
                request,
                "Please extract text before generating a summary."
            )
        else:
            document.summary = generate_summary(document.extracted_text)
            document.save(update_fields=["summary"])

            messages.success(
                request,
                "Document summary generated successfully!"
            )

    return redirect("home")
