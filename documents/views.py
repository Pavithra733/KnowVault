from django.shortcuts import render, redirect, get_object_or_404
from django.contrib import messages
from .models import Document

from documents.utils.text_extractor import extract_text
from documents.utils.summarizer import generate_summary
from documents.utils.embedding_utils import (
    semantic_search,
    generate_document_embeddings,
    answer_question,
)


def home(request):
    search_query = request.GET.get("q", "").strip()
    search_type = request.GET.get("search_type", "keyword")

    # Variables for AI question answering
    ai_question = ""
    ai_answer = ""
    ai_sources = []

    if request.method == "POST":

        action = request.POST.get("action", "upload")

        # Handle AI question answering
        if action == "ask_question":

            ai_question = request.POST.get("question", "").strip()

            if not ai_question:
                messages.error(request, "Please enter a question.")

            else:
                try:
                    result = answer_question(ai_question)

                    ai_answer = result["answer"]
                    ai_sources = result["sources"]

                except Exception as error:
                    messages.error(
                        request,
                        "Unable to generate an answer. Please try again."
                    )
                    print("AI question answering error:", error)

        # Handle document upload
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
                    title=title,
                    file=uploaded_file
                )

                try:
                    document.extracted_text = extract_text(
                        document.file.path
                    )

                    document.save(update_fields=["extracted_text"])

                    generate_document_embeddings(document)

                    messages.success(
                        request,
                        "Document uploaded, text extracted, and semantic indexing completed!"
                    )

                except Exception as error:
                    messages.warning(
                        request,
                        "Document uploaded, but text extraction or semantic indexing "
                        "could not be completed. Please check the server terminal."
                    )
                    print("Document processing error:", error)

                return redirect("home")

    documents = Document.objects.order_by("-uploaded_at")
    semantic_results = []

    if search_query:

        if search_type == "semantic":
            semantic_results = semantic_search(search_query)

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

            # AI question-answering data
            "ai_question": ai_question,
            "ai_answer": ai_answer,
            "ai_sources": ai_sources,
        },
    )


def delete_document(request, document_id):
    if request.method == "POST":
        document = get_object_or_404(Document, id=document_id)

        if document.file:
            document.file.delete(save=False)

        document.delete()
        messages.success(request, "Document deleted successfully!")

    return redirect("home")


def extract_document_text(request, document_id):
    document = get_object_or_404(Document, id=document_id)

    try:
        extracted_text = extract_text(document.file.path)

        if not extracted_text.strip():
            extracted_text = "No readable text found in this document."

        document.extracted_text = extracted_text
        document.save(update_fields=["extracted_text"])

        # Create embeddings after extracting text
        generate_document_embeddings(document)

    except Exception as error:
        extracted_text = f"Could not extract text: {error}"

    return render(
        request,
        "documents/extracted_text.html",
        {
            "document": document,
            "extracted_text": extracted_text,
        },
    )


def summarize_document(request, document_id):
    document = get_object_or_404(Document, id=document_id)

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