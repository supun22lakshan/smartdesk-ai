import { useEffect, useState, type FormEvent } from "react";

type Category = "Sales" | "Support" | "General" | "Complaint";
type Status = "Pending" | "Open" | "In Progress" | "Resolved";
type Inquiry = {
  _id: string;
  name: string;
  email: string;
  message: string;
  category: Category;
  aiResponse: string;
  status: Status;
  source: "ai" | "fallback" | "sample";
  createdAt: string;
};

type ApiMessage = { message?: string };
type InquiryListResponse = {
  inquiries: Inquiry[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  summary: {
    total: number;
    byStatus: Record<Status, number>;
    aiProcessed: number;
    fallbackSaved: number;
  };
};
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

async function readJson<T>(response: Response): Promise<T & ApiMessage> {
  const payload: unknown = await response.json().catch(() => ({}));
  return payload as T & ApiMessage;
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export default function App() {
  const [admin, setAdmin] = useState(false);
  const [token, setToken] = useState("");
  const [items, setItems] = useState<Inquiry[]>([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState<InquiryListResponse["summary"]>({
    total: 0,
    byStatus: { Pending: 0, Open: 0, "In Progress": 0, Resolved: 0 },
    aiProcessed: 0,
    fallbackSaved: 0,
  });
  const [customerBusy, setCustomerBusy] = useState(false);
  const [adminBusy, setAdminBusy] = useState(false);
  const [updatingId, setUpdatingId] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Inquiry | null>(null);
  const [aiState, setAiState] = useState<"unknown" | "connected" | "offline">("unknown");
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [credentials, setCredentials] = useState({ email: "", password: "" });
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedInquiry, setSelectedInquiry] = useState<Inquiry | null>(null);

  // Keep the admin workspace route and login session across page reloads.
  useEffect(() => {
    if (window.location.hash !== "#admin") return;

    setAdmin(true);
    const savedToken = window.sessionStorage.getItem("smartdesk_admin_token");
    if (savedToken) {
      setToken(savedToken);
      void refreshInquiries(savedToken);
    }
  }, []);

  function inquiryQueryUrl(nextPage: number, category = categoryFilter, status = statusFilter, search = searchTerm) {
    const params = new URLSearchParams({ page: String(nextPage), limit: "20" });
    if (category !== "All") params.set("category", category);
    if (status !== "All") params.set("status", status);
    if (search.trim()) params.set("search", search.trim());
    return `${API}/inquiries?${params.toString()}`;
  }

  const filteredItems = items.filter((item) => {
    const matchesCategory = categoryFilter === "All" || item.category === categoryFilter;
    const matchesStatus = statusFilter === "All" || item.status === statusFilter;
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch = !term || [
      item.name, item.email, item.message, item.aiResponse, item.category,
    ].some((value) => value.toLowerCase().includes(term));
    return matchesCategory && matchesStatus && matchesSearch;
  });
  const aiFilteredItems = filteredItems.filter((item) => item.source === "ai");
  const fallbackFilteredItems = filteredItems.filter((item) => item.source !== "ai");
  const statusAnalytics: { label: Status; count: number }[] = [
    { label: "Pending", count: summary.byStatus.Pending },
    { label: "Open", count: summary.byStatus.Open },
    { label: "In Progress", count: summary.byStatus["In Progress"] },
    { label: "Resolved", count: summary.byStatus.Resolved },
  ];
  const maxStatusCount = Math.max(1, ...statusAnalytics.map((entry) => entry.count));

  async function sendInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCustomerBusy(true);
    setError("");

    try {
      const response = await fetch(`${API}/inquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await readJson<{ inquiry: Inquiry }>(response);
      if (!response.ok) throw new Error(data.message || "Unable to submit inquiry.");

      setResult(data.inquiry);
      setAiState(data.inquiry.source === "ai" ? "connected" : "offline");
      setForm({ name: "", email: "", message: "" });
    } catch (requestError) {
      setError(errorMessage(requestError, "The request could not be completed."));
    } finally {
      setCustomerBusy(false);
    }
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdminBusy(true);
    setError("");

    try {
      const loginResponse = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });
      const loginData = await readJson<{ token: string }>(loginResponse);
      if (!loginResponse.ok) throw new Error(loginData.message || "Sign-in failed.");

      const inquiriesResponse = await fetch(inquiryQueryUrl(1), {
        headers: { Authorization: `Bearer ${loginData.token}` },
      });
      const inquiriesData = await readJson<InquiryListResponse>(inquiriesResponse);
      if (!inquiriesResponse.ok) {
        throw new Error(inquiriesData.message || "Unable to load inquiries.");
      }

      setItems(inquiriesData.inquiries);
      setPage(inquiriesData.pagination.page);
      setPagination(inquiriesData.pagination);
      setSummary(inquiriesData.summary);
      window.sessionStorage.setItem("smartdesk_admin_token", loginData.token);
      setToken(loginData.token);
      setCredentials({ email: "", password: "" });
    } catch (requestError) {
      setError(errorMessage(requestError, "Sign-in could not be completed."));
    } finally {
      setAdminBusy(false);
    }
  }

  async function refreshInquiries(
    authToken: string,
    nextPage = page,
    category = categoryFilter,
    status = statusFilter,
    search = searchTerm,
  ) {
    setRefreshing(true);
    setError("");

    try {
      const response = await fetch(inquiryQueryUrl(nextPage, category, status, search), {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await readJson<InquiryListResponse>(response);
      if (response.status === 401) {
        window.sessionStorage.removeItem("smartdesk_admin_token");
        setToken("");
        setItems([]);
        setPagination({ page: 1, limit: 20, total: 0, totalPages: 1 });
        setSummary({ total: 0, byStatus: { Pending: 0, Open: 0, "In Progress": 0, Resolved: 0 }, aiProcessed: 0, fallbackSaved: 0 });
        throw new Error("Your admin session has expired. Please sign in again.");
      }
      if (!response.ok) throw new Error(data.message || "Unable to refresh inquiries.");
      setItems(data.inquiries);
      setPage(data.pagination.page);
      setPagination(data.pagination);
      setSummary(data.summary);
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to refresh inquiries."));
    } finally {
      setRefreshing(false);
    }
  }

  async function updateStatus(id: string, status: Status) {
    setError("");
    setUpdatingId(id);

    try {
      const response = await fetch(`${API}/inquiries/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await readJson<{ inquiry: Inquiry }>(response);
      if (response.status === 401) {
        window.sessionStorage.removeItem("smartdesk_admin_token");
        setToken("");
        setItems([]);
        throw new Error("Your admin session has expired. Please sign in again.");
      }
      if (!response.ok) throw new Error(data.message || "Status update failed.");

      setItems((previous) =>
        previous.map((item) => (item._id === id ? data.inquiry : item)),
      );
      await refreshInquiries(token);
    } catch (requestError) {
      setError(errorMessage(requestError, "Status update failed."));
    } finally {
      setUpdatingId("");
    }
  }

  function signOut() {
    window.sessionStorage.removeItem("smartdesk_admin_token");
    setToken("");
    setItems([]);
    setPage(1);
    setPagination({ page: 1, limit: 20, total: 0, totalPages: 1 });
    setSummary({ total: 0, byStatus: { Pending: 0, Open: 0, "In Progress": 0, Resolved: 0 }, aiProcessed: 0, fallbackSaved: 0 });
    setError("");
    setCategoryFilter("All");
    setStatusFilter("All");
    setSearchTerm("");
  }

  function goToCustomerView() {
    if (
      token &&
      !window.confirm(
        "Are you sure you want to sign out of the admin workspace and return to the customer page?",
      )
    ) {
      return;
    }

    signOut();
    window.location.hash = "";
    setAdmin(false);
  }

  return (
    <div className="shell">
      <header>
        <button
          className="logo"
          type="button"
          onClick={goToCustomerView}
          aria-label="SmartDesk AI customer home"
        >
          <span>✳</span> smartdesk<span className="green">.ai</span>
        </button>
        <nav aria-label="Main navigation">
          <button
            className={!admin ? "selected" : ""}
            type="button"
            aria-current={!admin ? "page" : undefined}
            onClick={goToCustomerView}
          >
            Customer
          </button>
          <button
            className={admin ? "selected" : ""}
            type="button"
            aria-current={admin ? "page" : undefined}
            onClick={() => {
              window.location.hash = "admin";
              setAdmin(true);
              setError("");
            }}
          >
            Admin workspace
          </button>
        </nav>
        <small>● Secure workspace</small>
      </header>

      {!admin ? (
        <main className="customer">
          <section className="intro">
            <label>✦ &nbsp;AI-POWERED CUSTOMER EXPERIENCE</label>
            <h1>
              Every question deserves <em>a thoughtful answer.</em>
            </h1>
            <p>
              Tell us what you need. SmartDesk AI understands your inquiry,
              routes it to the right category, and gives you a helpful first response.
            </p>
            <div className="features">
              <span>✓ Intelligent categorization</span>
              <span>✓ Fast first response</span>
            </div>
          </section>

          <section className="panel" aria-labelledby="inquiry-title">
            <label>GET IN TOUCH</label>
            <h2 id="inquiry-title">How can we help?</h2>
            <p>Share a few details. SmartDesk will use AI when available and safely save every valid inquiry.</p>
            <div className={`ai-status ${aiState}`} role="status" aria-live="polite">
              <span className="status-dot" />
              {aiState === "connected" ? "AI CONNECTED · Your last inquiry received an AI response" : aiState === "offline" ? "AI OFFLINE · Inquiries are being saved in standard mode" : "AI STATUS · Verified when your inquiry is submitted"}
            </div>

            {result ? (
              <div className="answer" role="status" aria-live="polite">
                <h3>✓ Your inquiry is received.</h3>
                <div className="chat-thread" aria-label="Your conversation with SmartDesk AI">
                  <div className="chat-bubble customer-bubble">
                    <small>You</small>
                    <p>{result.message}</p>
                  </div>
                  <div className="chat-bubble assistant-bubble">
                    <small>{result.source === "ai" ? `SmartDesk AI · ${result.category}` : "SmartDesk · Standard receipt"}</small>
                    <p>{result.aiResponse}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setResult(null)}>
                  Submit another inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={sendInquiry}>
                <label>
                  Full name
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    autoComplete="name"
                    value={form.name}
                    onChange={(event) =>
                      setForm({ ...form, name: event.target.value })
                    }
                    placeholder="Your name"
                  />
                </label>
                <label>
                  Email address
                  <input
                    required
                    type="email"
                    maxLength={254}
                    autoComplete="email"
                    value={form.email}
                    onChange={(event) =>
                      setForm({ ...form, email: event.target.value })
                    }
                    placeholder="you@example.com"
                  />
                </label>
                <label>
                  Your inquiry
                  <textarea
                    required
                    minLength={10}
                    maxLength={3000}
                    rows={5}
                    value={form.message}
                    onChange={(event) =>
                      setForm({ ...form, message: event.target.value })
                    }
                    placeholder="Describe how we can help..."
                  />
                </label>
                {error && <div className="error" role="alert">{error}</div>}
                <button className="primary" type="submit" disabled={customerBusy}>
                  {customerBusy ? "Analyzing..." : "Send inquiry →"}
                </button>
                <small className="privacy">
                  Your information is handled securely.
                </small>
              </form>
            )}
          </section>
        </main>
      ) : (
        <main className="admin">
          <section className="panel" aria-labelledby="workspace-title">
            {!token ? (
              <>
                <label>TEAM ACCESS</label>
                <h2 id="workspace-title">Welcome back.</h2>
                <p>Sign in to manage customer conversations.</p>
                <form onSubmit={signIn} autoComplete="off">
                  <label>
                    Admin email
                    <input
                      type="email"
                      name="smartdesk-admin-email"
                      required
                      autoComplete="off"
                      value={credentials.email}
                      onChange={(event) =>
                        setCredentials({ ...credentials, email: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    Password
                    <input
                      type="password"
                      name="smartdesk-admin-password"
                      required
                      autoComplete="new-password"
                      value={credentials.password}
                      onChange={(event) =>
                        setCredentials({ ...credentials, password: event.target.value })
                      }
                    />
                  </label>
                  {error && <div className="error" role="alert">{error}</div>}
                  <button className="primary" type="submit" disabled={adminBusy}>
                    {adminBusy ? "Signing in..." : "Sign in →"}
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="dashhead">
                  <div>
                    <label>OVERVIEW</label>
                    <h2 id="workspace-title">Inquiry workspace</h2>
                  </div>
                  <div className="admin-actions">
                    <button type="button" onClick={() => void refreshInquiries(token)} disabled={refreshing}>
                      {refreshing ? "Refreshing..." : "↻ Refresh"}
                    </button>
                    <button type="button" onClick={goToCustomerView}>
                      Customer view
                    </button>
                    <button type="button" onClick={signOut}>Sign out</button>
                  </div>
                </div>

                <nav className="workspace-shortcuts" aria-label="Workspace sections">
                  <button type="button" onClick={() => document.getElementById("dashboard-summary")?.scrollIntoView({ behavior: "smooth" })}>Overview</button>
                  <button type="button" onClick={() => document.getElementById("category-analytics")?.scrollIntoView({ behavior: "smooth" })}>Analytics</button>
                  <button type="button" onClick={() => document.getElementById("conversation-list")?.scrollIntoView({ behavior: "smooth" })}>Conversations</button>
                </nav>

                <div className="stats" id="dashboard-summary" aria-label="Inquiry status summary">
                  <div>
                    <small>Total inquiries</small>
                    <b>{summary.total}</b>
                  </div>
                  <div>
                    <small>Pending</small>
                    <b>{summary.byStatus.Pending}</b>
                  </div>
                  <div>
                    <small>Open</small>
                    <b>{summary.byStatus.Open}</b>
                  </div>
                  <div>
                    <small>In progress</small>
                    <b>{summary.byStatus["In Progress"]}</b>
                  </div>
                  <div>
                    <small>Resolved</small>
                    <b>{summary.byStatus.Resolved}</b>
                  </div>
                </div>

                {error && <div className="error" role="alert">{error}</div>}

                <div className="processing-stats" aria-label="AI processing summary">
                  <div className="processing-card ai-card"><small>AI PROCESSED</small><b>{summary.aiProcessed}</b><span>Successfully answered by AI</span></div>
                  <div className="processing-card fallback-card"><small>STANDARD / FALLBACK SAVED</small><b>{summary.fallbackSaved}</b><span>Safely stored without an AI response</span></div>
                </div>

                <section className="status-analytics" id="category-analytics" aria-labelledby="status-analytics-title">
                  <div className="analytics-heading">
                    <div><label>WORKLOAD BREAKDOWN</label><h3 id="status-analytics-title">Inquiry status analytics</h3></div>
                    <span>Matching inquiries · {summary.total}</span>
                  </div>
                  <div className="status-bars">
                    {statusAnalytics.map((entry) => (
                      <div className="status-bar-row" key={entry.label}>
                        <div className="status-bar-label"><span>{entry.label}</span><b>{entry.count}</b></div>
                        <div className="status-bar-track" role="img" aria-label={`${entry.label}: ${entry.count} inquiries`}>
                          <span style={{ width: `${(entry.count / maxStatusCount) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="category-overview" aria-label="Category overview for the current page">
                  <div className="category-overview-heading"><h3>Category overview</h3><span>Current page</span></div>
                  <div className="category-overview-grid">
                    {(["Sales", "Support", "General", "Complaint"] as Category[]).map((category) => (
                      <div className="category-tile" key={category}><span>{category}</span><b>{items.filter((item) => item.category === category).length}</b></div>
                    ))}
                  </div>
                </section>

                <div className="list-heading" id="conversation-list">
                  <div>
                    <h3>Customer conversations</h3>
                    <small className="result-count">
                      Showing {filteredItems.length} on this page · {pagination.total} matching inquiries
                    </small>
                  </div>
                  <div className="filters">
                    <input
                      className="search-input"
                      type="search"
                      aria-label="Search customer inquiries"
                      placeholder="Search conversations..."
                      value={searchTerm}
                      onChange={(event) => setSearchTerm(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void refreshInquiries(token, 1, categoryFilter, statusFilter, searchTerm);
                        }
                      }}
                    />
                    <button
                      className="search-button"
                      type="button"
                      onClick={() => void refreshInquiries(token, 1, categoryFilter, statusFilter, searchTerm)}
                      disabled={refreshing}
                    >
                      Search
                    </button>
                    <select
                      aria-label="Filter by category"
                      value={categoryFilter}
                      onChange={(event) => { const value = event.target.value; setCategoryFilter(value); void refreshInquiries(token, 1, value, statusFilter, searchTerm); }}
                    >
                      <option>All</option>
                      <option>Sales</option>
                      <option>Support</option>
                      <option>General</option>
                      <option>Complaint</option>
                    </select>
                    <select
                      aria-label="Filter by status"
                      value={statusFilter}
                      onChange={(event) => { const value = event.target.value; setStatusFilter(value); void refreshInquiries(token, 1, categoryFilter, value, searchTerm); }}
                    >
                      <option>All</option>
                      <option>Pending</option>
                      <option>Open</option>
                      <option>In Progress</option>
                      <option>Resolved</option>
                    </select>
                  </div>
                </div>

                <div className="pagination-controls" aria-label="Inquiry pagination">
                  <button type="button" onClick={() => void refreshInquiries(token, page - 1)} disabled={refreshing || page <= 1}>← Previous</button>
                  <span>Page {pagination.page} of {pagination.totalPages}</span>
                  <button type="button" onClick={() => void refreshInquiries(token, page + 1)} disabled={refreshing || page >= pagination.totalPages}>Next →</button>
                </div>

                <div className="inquiry-groups">
                  <section className="inquiry-group ai-group">
                    <div className="group-heading"><h3>AI processed inquiries</h3><span>{aiFilteredItems.length}</span></div>
                    <p>Inquiries successfully categorized and answered by the AI provider.</p>
                    {aiFilteredItems.length === 0 ? <div className="group-empty">No AI-processed inquiries in this view.</div> : aiFilteredItems.map((item) => (
                      <article className="record" key={item._id}>
                        <div><b>{item.name}</b> <span className="tag ai-tag">AI PROCESSED</span>
                          <small>{item.email} · {item.category} · {new Date(item.createdAt).toLocaleString()}</small>
                          <p>{item.message}</p><p className="response">{item.aiResponse}</p><button className="detail-button" type="button" onClick={() => setSelectedInquiry(item)}>View details</button></div>
                        <select aria-label={`Update status for inquiry from ${item.name}`} value={item.status} disabled={updatingId === item._id} onChange={(event) => void updateStatus(item._id, event.target.value as Status)}>
                          <option>Pending</option><option>Open</option><option>In Progress</option><option>Resolved</option>
                        </select>
                      </article>
                    ))}
                  </section>
                  <section className="inquiry-group fallback-group">
                    <div className="group-heading"><h3>Standard / fallback inquiries</h3><span>{fallbackFilteredItems.length}</span></div>
                    <p>Inquiries saved securely when AI is not configured or the provider is unavailable.</p>
                    {fallbackFilteredItems.length === 0 ? <div className="group-empty">No standard or fallback inquiries in this view.</div> : fallbackFilteredItems.map((item) => (
                      <article className="record" key={item._id}>
                        <div><b>{item.name}</b> <span className="tag fallback-tag">{item.source === "sample" ? "SAMPLE" : "SAVED WITHOUT AI"}</span>
                          <small>{item.email} · {item.category} · {new Date(item.createdAt).toLocaleString()}</small>
                          <p>{item.message}</p><p className="response">{item.aiResponse}</p><button className="detail-button" type="button" onClick={() => setSelectedInquiry(item)}>View details</button></div>
                        <select aria-label={`Update status for inquiry from ${item.name}`} value={item.status} disabled={updatingId === item._id} onChange={(event) => void updateStatus(item._id, event.target.value as Status)}>
                          <option>Pending</option><option>Open</option><option>In Progress</option><option>Resolved</option>
                        </select>
                      </article>
                    ))}
                  </section>
                </div>

                {selectedInquiry && (
                  <section className="inquiry-detail" aria-labelledby="inquiry-detail-title">
                    <div className="detail-heading"><div><label>CONVERSATION DETAILS</label><h3 id="inquiry-detail-title">{selectedInquiry.name}</h3></div><button type="button" onClick={() => setSelectedInquiry(null)}>Close</button></div>
                    <div className="detail-meta"><span>{selectedInquiry.email}</span><span>{selectedInquiry.category}</span><span>{selectedInquiry.status}</span><span>{new Date(selectedInquiry.createdAt).toLocaleString()}</span><span>{selectedInquiry.source === "ai" ? "AI processed" : "Standard / fallback"}</span></div>
                    <div className="detail-message"><small>CUSTOMER INQUIRY</small><p>{selectedInquiry.message}</p></div>
                    <div className="detail-response"><small>{selectedInquiry.source === "ai" ? "AI RESPONSE" : "STANDARD RECEIPT"}</small><p>{selectedInquiry.aiResponse}</p></div>
                  </section>
                )}
              </>
            )}
          </section>
        </main>
      )}

      <footer>
        © {new Date().getFullYear()} SmartDesk AI
        <span>Thoughtful support, powered by intelligence.</span>
      </footer>
    </div>
  );
}
