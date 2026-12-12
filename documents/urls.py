
from django.urls import path
from . import views, api_views

urlpatterns = [
    # Existing Django routes
    path("", views.home, name="home"),

    path(
        "delete/<int:document_id>/",
        views.delete_document,
        name="delete_document"
    ),

    path(
        "extract/<int:document_id>/",
        views.extract_document_text,
        name="extract_document_text"
    ),

    path(
        "summarize/<int:document_id>/",
        views.summarize_document,
        name="summarize_document"
    ),

    # New React API routes
    path(
        "api/csrf/",
        api_views.api_csrf_token,
        name="api_csrf_token"
    ),
        # Authentication routes
    path(
        "api/auth/signup/",
        api_views.api_signup,
        name="api_signup"
    ),
    path(
        "api/auth/login/",
        api_views.api_login,
        name="api_login"
    ),
    path(
        "api/auth/logout/",
        api_views.api_logout,
        name="api_logout"
    ),
    path(
        "api/auth/me/",
        api_views.api_auth_me,
        name="api_auth_me"
    ),

    path(
        "api/documents/",
        api_views.api_documents,
        name="api_documents"
    ),
    path(
    "api/documents/upload/",
    api_views.api_upload_document,
    name="api_upload_document"
    ),
    path(
    "api/documents/<int:document_id>/delete/",
    api_views.api_delete_document,
    name="api_delete_document"
),

    path(
        "api/ask/",
        api_views.api_ask,
        name="api_ask"
    ),
]
