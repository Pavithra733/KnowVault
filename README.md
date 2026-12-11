# KnowVault – AI-Powered Document Intelligence Platform

KnowVault is an AI-powered document intelligence platform that helps users upload, summarize, search, and understand their documents.

It uses **Semantic Search** and **Retrieval-Augmented Generation (RAG)** to generate context-aware answers based on uploaded documents.

## Features

- **Document Upload:** Upload PDF and TXT documents.
- **Automatic Summarization:** Generate document summaries using Google Gemini.
- **Semantic Search:** Retrieve relevant information based on the meaning of a query.
- **AI Question Answering:** Ask questions and receive answers grounded in uploaded documents.
- **Source References:** View relevant document passages used to generate answers.
- **Document Management:** View and delete uploaded documents.
- **Responsive UI:** Simple and user-friendly React interface.

## Tech Stack

- **Frontend:** React.js, Vite, HTML, CSS, JavaScript
- **Backend:** Python, Django
- **Database:** SQLite
- **AI Integration:** Google Gemini API
- **Embeddings:** Gemini Embedding Model
- **Search:** Semantic Search, Cosine Similarity
- **Architecture:** Retrieval-Augmented Generation (RAG)

## How It Works

1. Upload a PDF or TXT document.
2. The Django backend extracts the document text.
3. Gemini generates an automatic summary.
4. The extracted text is divided into smaller chunks.
5. Embeddings are generated for the document chunks.
6. When a user asks a question, the system searches for semantically relevant chunks.
7. The retrieved content is passed to Gemini.
8. The generated answer and relevant source passages are displayed to the user.

## Getting Started

### Prerequisites

- Python
- Node.js and npm
- Google Gemini API key

### Clone the Repository

```bash
git clone https://github.com/Pavithra733/KnowVault.git
cd KnowVault
```

### Configure Environment Variables

Create a `.env` file in the project root:

```env
SECRET_KEY=your_django_secret_key
GEMINI_API_KEY=your_gemini_api_key
```

Do not upload your actual `.env` file or API keys to GitHub.

### Run the Backend

Install the required Python dependencies, then run:

```bash
python manage.py migrate
python manage.py runserver
```

### Run the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL displayed by Vite in your browser.

## Author

**Pavithra Mukku**

GitHub: [Pavithra733](https://github.com/Pavithra733)
## Screenshots

### Document Library
![KnowVault Document Library](screenshots/documents.png)

### AI Assistant – Generated Answer
![KnowVault AI Answer](screenshots/ai-assistant-answer.png)

### AI Assistant – Source References
![KnowVault AI Sources](screenshots/ai-assistant-sources.png)
