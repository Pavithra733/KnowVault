
import { useEffect, useState, useRef } from "react";
import ReactMarkdown from "react-markdown";
import "./App.css";

function App() {
  // Authentication states
  const [user, setUser] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [authUsername, setAuthUsername] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [isAuthenticating, setIsAuthenticating] = useState(false);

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

  // Get Django CSRF token
  async function getCsrfToken() {
    const response = await fetch("/api/csrf/", {
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error("Unable to obtain security token.");
    }

    const data = await response.json();
    return data.csrfToken;
  }

  // Check current login session
  async function checkAuth() {
    const response = await fetch("/api/auth/me/", {
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error("Unable to check login session.");
    }

    const data = await response.json();

    if (data.authenticated) {
      setUser(data);
      return true;
    }

    setUser(null);
    return false;
  }

  // Fetch only the logged-in user's documents
  async function fetchDocuments() {
    setIsLoadingDocuments(true);
    setDocumentsError("");

    try {
      const response = await fetch("/api/documents/", {
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to fetch documents.");
      }

      setDocuments(data.documents || []);
    } catch (error) {
      setDocumentsError(error.message);
    } finally {
      setIsLoadingDocuments(false);
    }
  }

  // Check authentication when the app loads
  useEffect(() => {
    let isMounted = true;

    async function initializeApp() {
      try {
        const response = await fetch("/api/auth/me/", {
          credentials: "include",
        });

        if (!response.ok) {
          throw new Error("Unable to check login session.");
        }

        const data = await response.json();

        if (!isMounted) return;

        if (data.authenticated) {
          setUser(data);

          const documentsResponse = await fetch("/api/documents/", {
            credentials: "include",
          });

          const documentsData = await documentsResponse.json();

          if (!documentsResponse.ok) {
            throw new Error(
              documentsData.error || "Unable to fetch documents."
            );
          }

          if (isMounted) {
            setDocuments(documentsData.documents || []);
          }
        } else {
          setUser(null);
        }
      } catch (error) {
        if (isMounted) {
          setDocumentsError(error.message);
        }
      } finally {
        if (isMounted) {
          setIsLoadingDocuments(false);
          setIsCheckingAuth(false);
        }
      }
    }

    initializeApp();

    return () => {
      isMounted = false;
    };
  }, []);

  // Handle login and signup
  async function handleAuthentication(event) {
    event.preventDefault();

    setAuthError("");
    setIsAuthenticating(true);

    try {
      const csrfToken = await getCsrfToken();

      const endpoint =
        authMode === "signup"
          ? "/api/auth/signup/"
          : "/api/auth/login/";

      const requestBody =
        authMode === "signup"
          ? {
              username: authUsername.trim(),
              email: authEmail.trim(),
              password: authPassword,
            }
          : {
              username: authUsername.trim(),
              password: authPassword,
            };

      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrfToken,
        },
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Authentication failed.");
      }

      // Get the authenticated user's details
      const loggedIn = await checkAuth();

      if (!loggedIn) {
        throw new Error("Login was not completed. Please try again.");
      }

      // Clear authentication form
      setAuthUsername("");
      setAuthEmail("");
      setAuthPassword("");

      // Load the user's private documents
      await fetchDocuments();
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setIsAuthenticating(false);
    }
  }

  // Handle logout
  async function handleLogout() {
    try {
      const csrfToken = await getCsrfToken();

      const response = await fetch("/api/auth/logout/", {
        method: "POST",
        credentials: "include",
        headers: {
          "X-CSRFToken": csrfToken,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to log out.");
      }

      setUser(null);
      setDocuments([]);
      setQuestion("");
      setAnswer(null);
      setAskError("");
      setUploadError("");
      setUploadSuccess("");
      setDocumentsError("");
    } catch (error) {
      alert(error.message);
    }
  }

  // Handle document upload
  async function handleUpload(event) {
    const file = event.target.files[0];

    if (!file) return;

    setIsUploading(true);
    setUploadError("");
    setUploadSuccess("");

    try {
      const csrfToken = await getCsrfToken();

      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/documents/upload/", {
        method: "POST",
        credentials: "include",
        headers: {
          "X-CSRFToken": csrfToken,
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Document upload failed.");
      }

      setUploadSuccess(data.message || "Document uploaded successfully.");

      await fetchDocuments();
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
      const csrfToken = await getCsrfToken();

      const response = await fetch(
        `/api/documents/${documentId}/delete/`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "X-CSRFToken": csrfToken,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to delete document.");
      }

      await fetchDocuments();
      alert(data.message || "Document deleted successfully.");
    } catch (error) {
      alert(error.message);
    }
  }

  // Handle AI question submission
  async function handleAskQuestion(event) {
    event.preventDefault();

    if (!question.trim()) return;

    setIsAsking(true);
    setAskError("");
    setAnswer(null);

    try {
      const csrfToken = await getCsrfToken();

      const response = await fetch("/api/ask/", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrfToken,
        },
        body: JSON.stringify({
          question: question.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to generate an answer.");
      }

      setAnswer(data);
    } catch (error) {
      setAskError(error.message);
    } finally {
      setIsAsking(false);
    }
  }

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

  // Authentication loading screen
  if (isCheckingAuth) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="brand-icon">K</div>
          <h2>KnowVault</h2>
          <p>Checking your workspace...</p>
        </div>
      </div>
    );
  }

  // Login and signup screen
  if (!user) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <a href="/" className="auth-brand">
            <span className="brand-icon">K</span>
            <span>KnowVault</span>
          </a>

          <p className="eyebrow">YOUR PERSONAL KNOWLEDGE SPACE</p>

          <h1>
            {authMode === "login"
              ? "Welcome back"
              : "Create your account"}
          </h1>

          <p className="auth-description">
            {authMode === "login"
              ? "Log in to explore your documents and get AI-powered answers."
              : "Create an account to build your own private document library."}
          </p>

          <form className="auth-form" onSubmit={handleAuthentication}>
            <label htmlFor="auth-username">Username</label>
            <input
              id="auth-username"
              type="text"
              placeholder="Enter your username"
              value={authUsername}
              onChange={(e) => setAuthUsername(e.target.value)}
              required
              autoComplete="username"
              disabled={isAuthenticating}
            />

            {authMode === "signup" && (
              <>
                <label htmlFor="auth-email">Email address</label>
                <input
                  id="auth-email"
                  type="email"
                  placeholder="Enter your email"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  required
                  autoComplete="email"
                  disabled={isAuthenticating}
                />
              </>
            )}

            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              placeholder="Enter your password"
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              required
              autoComplete={
                authMode === "login"
                  ? "current-password"
                  : "new-password"
              }
              disabled={isAuthenticating}
            />

            {authError && (
              <div className="ai-error">{authError}</div>
            )}

            <button
              type="submit"
              className="auth-submit"
              disabled={isAuthenticating}
            >
              {isAuthenticating
                ? "Please wait..."
                : authMode === "login"
                ? "Log in"
                : "Create account"}
            </button>
          </form>

          <p className="auth-switch">
            {authMode === "login"
              ? "Don't have an account?"
              : "Already have an account?"}

            <button
              type="button"
              onClick={() => {
                setAuthMode(
                  authMode === "login" ? "signup" : "login"
                );
                setAuthError("");
              }}
              disabled={isAuthenticating}
            >
              {authMode === "login" ? "Sign up" : "Log in"}
            </button>
          </p>
        </div>
      </div>
    );
  }

  // Main KnowVault dashboard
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
          <div className="sidebar-avatar">
            {user.username?.slice(0, 2).toUpperCase() || "KV"}
          </div>

          <div className="sidebar-user">
            <strong>{user.username}</strong>
            <small>Personal library</small>
            <button
              type="button"
              className="logout-button"
              onClick={handleLogout}
            >
              Log out
            </button>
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
            Your private knowledge workspace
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

            {askError && (
              <div className="ai-error">{askError}</div>
            )}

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

          {uploadError && (
            <p className="ai-error">{uploadError}</p>
          )}

          {uploadSuccess && (
            <p>{uploadSuccess}</p>
          )}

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
