
import { useEffect, useState, useRef } from "react";
import ReactMarkdown from "react-markdown";
import "./App.css";

function App() {
  // Document states
  const [documents, setDocuments] = useState([]);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(true);
  const [documentsError, setDocumentsError] = useState("");

  const fileInputRef = useRef(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");

  // AI question-answering states
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState(null);
  const [isAsking, setIsAsking] = useState(false);
  const [askError, setAskError] = useState("");

  // Group sources by document title
  const groupedSources = (answer?.sources || []).reduce(
    (groups, source) => {
      const title = source.documentTitle || "Untitled document";

      if (!groups[title]) {
        groups[title] = [];
      }

      groups[title].push(source);
      return groups;
    },
    {}
  );

  // Handle document upload
  async function handleUpload(event) {
    const file = event.target.files[0];

    if (!file) return;

    setIsUploading(true);
    setUploadError("");
    setUploadSuccess("");

    try {
      // Get CSRF token
      const csrfResponse = await fetch("/api/csrf/");

      if (!csrfResponse.ok) {
        throw new Error("Unable to obtain security token.");
      }

      const csrfData = await csrfResponse.json();

      // Prepare file data
      const formData = new FormData();
      formData.append("file", file);

      // Upload document
      const response = await fetch("/api/documents/upload/", {
        method: "POST",
        headers: {
          "X-CSRFToken": csrfData.csrfToken,
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Document upload failed.");
      }

      setUploadSuccess(data.message);

      // Refresh document library
      const documentsResponse = await fetch("/api/documents/");

      if (!documentsResponse.ok) {
        throw new Error("Uploaded, but unable to refresh the library.");
      }

      const documentsData = await documentsResponse.json();
      setDocuments(documentsData.documents || []);

    } catch (error) {
      setUploadError(error.message);

    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  }

  // Handle document deletion
  async function handleDeleteDocument(documentId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this document?"
    );

    if (!confirmed) return;

    try {
      const csrfResponse = await fetch("/api/csrf/");

      if (!csrfResponse.ok) {
        throw new Error("Unable to obtain security token.");
      }

      const csrfData = await csrfResponse.json();

      const response = await fetch(
        `/api/documents/${documentId}/delete/`,
        {
          method: "POST",
          headers: {
            "X-CSRFToken": csrfData.csrfToken,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to delete document.");
      }

      // Refresh document library
      const documentsResponse = await fetch("/api/documents/");

      if (!documentsResponse.ok) {
        throw new Error("Document deleted, but unable to refresh the library.");
      }

      const documentsData = await documentsResponse.json();
      setDocuments(documentsData.documents || []);

      alert(data.message);

    } catch (error) {
      alert(error.message);
    }
  }

  // Fetch documents when the component loads
  useEffect(() => {
    let isMounted = true;

    async function fetchDocuments() {
      try {
        const response = await fetch("/api/documents/");

        if (!response.ok) {
          throw new Error("Unable to fetch documents.");
        }

        const data = await response.json();

        if (isMounted) {
          setDocuments(data.documents || []);
        }

      } catch (error) {
        if (isMounted) {
          setDocumentsError(error.message);
        }

      } finally {
        if (isMounted) {
          setIsLoadingDocuments(false);
        }
      }
    }

    fetchDocuments();

    return () => {
      isMounted = false;
    };
  }, []);

  // Handle AI question submission
  async function handleAskQuestion(event) {
    event.preventDefault();

    if (!question.trim()) {
      return;
    }

    setIsAsking(true);
    setAskError("");
    setAnswer(null);

    try {
      // Get Django CSRF token
      const csrfResponse = await fetch("/api/csrf/");

      if (!csrfResponse.ok) {
        throw new Error("Unable to obtain security token.");
      }

      const csrfData = await csrfResponse.json();

      // Send question to Django
      const response = await fetch("/api/ask/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrfData.csrfToken,
        },
        body: JSON.stringify({
          question: question.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to generate an answer."
        );
      }

      // Store answer and sources
      setAnswer(data);

    } catch (error) {
      setAskError(error.message);

    } finally {
      setIsAsking(false);
    }
  }

  return (
    <div className="app-shell">

      {/* Sidebar */}
      <aside className="sidebar">
        <a href="#workspace" className="brand">
          <span className="brand-icon">K</span>

          <span className="brand-name">
            KnowVault
            <small>DOCUMENT INTELLIGENCE</small>
          </span>
        </a>

        <div className="sidebar-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          <a href="#workspace" className="nav-link active">
            <span>⌂</span> Overview
          </a>

          <a href="#documents" className="nav-link">
            <span>▤</span> Documents
          </a>

          <a href="#search" className="nav-link">
            <span>⌕</span> AI Assistant
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-avatar">KV</div>

          <div>
            <strong>My Workspace</strong>
            <small>Personal library</small>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="main-area">

        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> Overview
          </div>

          <div className="topbar-status">
            <span className="online-dot"></span>
            Your knowledge workspace
          </div>
        </header>

        {/* Welcome section */}
        <section id="workspace" className="welcome-section">
          <p className="eyebrow">
            YOUR DOCUMENTS. ONE CONVERSATION.
          </p>

          <h1>
            Find answers in<br />
            <span>what you know.</span>
          </h1>

          <p className="welcome-description">
            Bring your documents together and explore their
            knowledge with AI-powered question answering.
          </p>
        </section>

        {/* Main workspace */}
        <div className="content-grid">

          {/* AI Question Answering */}
          <section id="search" className="ask-card">

            <div className="card-heading">
              <div className="ai-icon">✦</div>

              <div>
                <h2>Ask your documents</h2>
                <p>Your AI-powered knowledge assistant</p>
              </div>
            </div>

            {/* Question form */}
            <form onSubmit={handleAskQuestion}>
              <textarea
                placeholder="Ask anything about your uploaded documents..."
                rows="3"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={isAsking}
                required
              />

              <div className="ask-card-footer">
                <span>Answers grounded in your documents</span>

                <button
                  type="submit"
                  disabled={isAsking || !question.trim()}
                >
                  {isAsking ? "Thinking..." : "Ask KnowVault →"}
                </button>
              </div>
            </form>

            {/* Error message */}
            {askError && (
              <div className="ai-error">
                {askError}
              </div>
            )}

            {/* AI Answer */}
            {answer && (
              <section className="ai-response" aria-live="polite">
                <h3>KnowVault's Answer</h3>

                <p className="answer-question">
                  {answer.question}
                </p>

                <div className="answer-text markdown-answer">
                  <ReactMarkdown
                    components={{
                      code({ children, className, ...props }) {
                        return (
                          <code className={className} {...props}>
                            {children}
                          </code>
                        );
                      },
                    }}
                  >
                    {answer.answer.replace(/\\([*_`])/g, "$1")}
                  </ReactMarkdown>
                </div>

                {/* Source documents */}
                {Object.keys(groupedSources).length > 0 && (
                  <div className="answer-sources">
                    <h4>Sources used</h4>

                    {Object.entries(groupedSources).map(([title, sources]) => (
                      <details className="source-document" key={title}>
                        <summary className="source-document-heading">
                          <h5>
                            {title} · {sources.length} passages
                          </h5>
                        </summary>

                        {sources.map((source) => (
                          <details
                            className="answer-source"
                            key={`${source.documentId}-${source.rank}`}
                          >
                            <summary>
                              <span className="passage-label">
                                Passage {source.rank}
                              </span>

                              <small className="similarity-score">
                                Similarity score: {Number(source.score).toFixed(4)}
                              </small>
                            </summary>

                            <p>{source.content}</p>

                            {source.fileUrl && (
                              <a
                                href={source.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Open original document →
                              </a>
                            )}
                          </details>
                        ))}
                      </details>
                    ))}
                  </div>
                )}
              </section>
            )}
          </section>

          {/* How it works */}
          <aside className="how-card">
            <p className="eyebrow">HOW IT WORKS</p>

            <h2>Knowledge, made useful.</h2>

            <div className="how-step">
              <span>01</span>

              <div>
                <strong>Upload documents</strong>
                <p>Bring your PDFs and text files together.</p>
              </div>
            </div>

            <div className="how-step">
              <span>02</span>

              <div>
                <strong>Find relevant context</strong>
                <p>Discover information across your files.</p>
              </div>
            </div>

            <div className="how-step">
              <span>03</span>

              <div>
                <strong>Get AI answers</strong>
                <p>Understand information with source references.</p>
              </div>
            </div>
          </aside>

        </div>

        {/* Document library */}
        <section id="documents" className="documents-panel">

          <div className="section-heading">
            <div>
              <p className="eyebrow">YOUR LIBRARY</p>

              <h2>Your documents</h2>

              <p>
                Manage and explore your knowledge collection.
              </p>
            </div>

            <>
              <input
                type="file"
                accept=".pdf,.txt"
                ref={fileInputRef}
                onChange={handleUpload}
                style={{ display: "none" }}
                disabled={isUploading}
              />

              <button
                type="button"
                className="upload-button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
              >
                {isUploading ? "Uploading..." : "+ Upload document"}
              </button>
            </>
          </div>

          {/* Upload messages */}
          {uploadError && (
            <p className="ai-error">{uploadError}</p>
          )}

          {uploadSuccess && (
            <p>{uploadSuccess}</p>
          )}

          {/* Document loading state */}
          {isLoadingDocuments ? (

            <div className="empty-state">
              <h3>Loading documents...</h3>
              <p>Please wait while we fetch your library.</p>
            </div>

          ) : documentsError ? (

            <div className="empty-state">
              <h3>Unable to load documents</h3>
              <p>{documentsError}</p>
            </div>

          ) : documents.length === 0 ? (

            <div className="empty-state">
              <div className="folder-icon">▤</div>

              <h3>No documents yet</h3>

              <p>
                Upload your first document to get started.
              </p>
            </div>

          ) : (

            <div className="document-grid">
              {documents.map((document) => (
                <article
                  className="document-card"
                  key={document.id}
                >

                  <div className="document-card-top">
                    <div className="document-card-icon">▤</div>

                    <div>
                      <h3>{document.title}</h3>

                      <p>
                        Uploaded{" "}
                        {new Date(
                          document.uploadedAt
                        ).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="document-card-summary">
                    {document.hasSummary && document.summary ? (
                      <details>
                        <summary>View document summary</summary>
                        <p>{document.summary}</p>
                      </details>
                    ) : (
                      <p>No summary available yet.</p>
                    )}
                  </div>

                  <div className="document-card-actions">
                    {document.fileUrl && (
                      <a
                        className="document-open-link"
                        href={document.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open original document →
                      </a>
                    )}

                    <button
                      type="button"
                      className="delete-button"
                      onClick={() => handleDeleteDocument(document.id)}
                    >
                      Delete
                    </button>
                  </div>

                </article>
              ))}
            </div>
          )}

        </section>

        {/* Footer */}
        <footer className="app-footer">
          <a href="#workspace" className="footer-brand">
            <span className="brand-icon">K</span>
            KnowVault
          </a>

          <p>Know your documents. Find what matters.</p>

          <span>Built with React, Django and Gemini</span>
        </footer>

      </main>
    </div>
  );
}

export default App;
