
from django.db import models
from django.contrib.auth.models import User


class Document(models.Model):
    owner = models.ForeignKey(
    User,
    on_delete=models.CASCADE,
    related_name="documents",
    null=True,
    blank=True
   )
    title = models.CharField(max_length=255)
    file = models.FileField(upload_to="uploads/")
    extracted_text = models.TextField(blank=True, default="")
    summary = models.TextField(blank=True, default="")
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title


class DocumentChunk(models.Model):
    document = models.ForeignKey(
        Document,
        on_delete=models.CASCADE,
        related_name="chunks"
    )

    chunk_index = models.PositiveIntegerField()
    content = models.TextField()
    embedding = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["chunk_index"]
        unique_together = ("document", "chunk_index")

    def __str__(self):
        return f"{self.document.title} - Chunk {self.chunk_index}"
