
import re
from io import BytesIO
from pypdf import PdfReader


def clean_extracted_text(text):

    # Remove page break characters
    text = text.replace("\x0c", "\n")

    # Remove repeated page headers
    text = re.sub(
        r"(?m)^\s*\d+\s+Python fundamentals\|\s*Rooman Technologies",
        "",
        text,
        flags=re.IGNORECASE
    )

    # Remove extra spaces and tabs
    text = re.sub(r"[ \t]+", " ", text)

    # Remove excessive blank lines
    text = re.sub(r"\n{3,}", "\n\n", text)

    return text.strip()


def extract_text(file):

    """
    Extract text from PDF or TXT files.

    Supports both local file paths and file objects
    from remote storage such as Supabase.
    """

    # Read file contents
    if hasattr(file, "read"):

        filename = file.name.lower()
        file.seek(0)
        file_content = file.read()

    else:

        filename = str(file).lower()

        with open(file, "rb") as uploaded_file:
            file_content = uploaded_file.read()

    # Extract TXT content
    if filename.endswith(".txt"):

        text = file_content.decode("utf-8")

    # Extract PDF content
    elif filename.endswith(".pdf"):

        reader = PdfReader(BytesIO(file_content))
        pages = []

        for page in reader.pages:

            page_text = page.extract_text()

            if page_text:
                pages.append(page_text)

        text = "\n\n".join(pages)

    else:
        raise ValueError("Only PDF and TXT files are supported.")

    return clean_extracted_text(text)
