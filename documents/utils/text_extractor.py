
import re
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


def extract_text(file_path):

    if file_path.lower().endswith(".txt"):

        with open(file_path, "r", encoding="utf-8") as file:
            text = file.read()

    elif file_path.lower().endswith(".pdf"):

        reader = PdfReader(file_path)
        pages = []

        for page in reader.pages:

            page_text = page.extract_text()

            if page_text:
                pages.append(page_text)

        text = "\n\n".join(pages)

    else:
        raise ValueError("Only PDF and TXT files are supported.")

    return clean_extracted_text(text)
