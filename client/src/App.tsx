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
  const [sourceFilter, setSourceFilter] = useState<"all" | "ai" | "standard">("all");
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
  const sourceFilteredItems = sourceFilter === "ai" ? aiFilteredItems : sourceFilter === "standard" ? fallbackFilteredItems : filteredItems;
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
    <div className="app-shell">
      {!admin ? (
        <header className="topbar customer-topbar">
          <button className="brand" type="button" onClick={goToCustomerView} aria-label="SmartDesk AI customer portal">
            <span className="brand-mark">✳</span><span>smartdesk<span className="brand-accent">.ai</span><small> CUSTOMER CARE</small></span>
          </button>
          <nav className="top-nav" aria-label="Customer navigation">
            <span className="customer-nav-note">A simpler way to get support</span>
            <button className="nav-link customer-admin-link" type="button" onClick={() => { window.location.hash = "admin"; setAdmin(true); setError(""); }}>Admin Dashboard <span aria-hidden="true">↗</span></button>
          </nav>
          <div className="secure-label"><span className="secure-dot" /> Customer support portal</div>
        </header>
      ) : (
        <header className="topbar admin-topbar">
          <button className="brand" type="button" onClick={() => { window.location.hash = "admin"; setAdmin(true); }} aria-label="SmartDesk AI admin workspace">
            <span className="brand-mark admin-brand-mark">✳</span><span>SmartDesk<span className="brand-accent">.ai</span><small> OPERATIONS CONSOLE</small></span>
          </button>
          <nav className="top-nav" aria-label="Administrator navigation">
            <span className="admin-nav-label">ADMIN DASHBOARD</span>
            <button className="nav-link customer-dashboard-link" type="button" onClick={goToCustomerView}><span aria-hidden="true">↗</span> Customer Dashboard</button>
          </nav>
          <div className="secure-label"><span className="secure-dot" /> Admin access</div>
        </header>
      )}

      {!admin ? (
        <main className="customer-page">
          <section className="customer-hero">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-line" /> AI-POWERED CUSTOMER EXPERIENCE</div>
              <h1>Good conversations start with <em>being heard.</em></h1>
              <p className="hero-description">A clearer way to get help. Tell us what you need and SmartDesk will organise your inquiry, identify the right team and prepare a helpful first response.</p>
              <div className="hero-points">
                <div><span className="point-icon">✓</span><span><b>Smart routing</b><small>Requests organised by category</small></span></div>
                <div><span className="point-icon">✦</span><span><b>Thoughtful first response</b><small>AI assistance when available</small></span></div>
              </div>
              <div className="hero-note"><span className="note-symbol">↗</span><span><b>One place for every question.</b><small>Your message is securely recorded for the team.</small></span></div>
            </div>

            <section className="inquiry-card" aria-labelledby="inquiry-title">
              <div className="card-topline"><span className="card-kicker">LET'S TALK</span><span className="card-step">01 <i>/</i> 01</span></div>
              <h2 id="inquiry-title">How can we help?</h2>
              <p className="form-intro">Share a few details and we'll take it from here.</p>
              <div className={"ai-status-pill " + aiState} role="status" aria-live="polite">
                <span className="status-dot" />
                {aiState === "connected" ? "AI response received" : aiState === "offline" ? "Standard mode · inquiry saving is available" : "AI availability checked on submission"}
              </div>
              {result ? (
                <div className="answer-panel" role="status" aria-live="polite">
                  <div className="success-mark">✓</div>
                  <h3>Your inquiry is in safe hands.</h3>
                  <p className="success-copy">We've received your message. Here's the response for this submission.</p>
                  <div className="conversation-preview">
                    <div className="conversation-bubble customer-bubble"><small>YOUR MESSAGE</small><p>{result.message}</p></div>
                    <div className="conversation-bubble assistant-bubble"><small>{result.source === "ai" ? "SMARTDESK AI · " + result.category.toUpperCase() : "SMARTDESK · STANDARD RECEIPT"}</small><p>{result.aiResponse}</p></div>
                  </div>
                  <button className="secondary-action" type="button" onClick={() => setResult(null)}>Send another inquiry <span>→</span></button>
                </div>
              ) : (
                <form className="customer-form" onSubmit={sendInquiry}>
                  <label>Full name<input required minLength={2} maxLength={80} autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Alex Morgan" /></label>
                  <label>Email address<input required type="email" maxLength={254} autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></label>
                  <label>Your inquiry<textarea required minLength={10} maxLength={3000} rows={5} value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} placeholder="Tell us a little about what you need help with..." /></label>
                  {error && <div className="error" role="alert">{error}</div>}
                  <button className="submit-button" type="submit" disabled={customerBusy}>{customerBusy ? "Preparing your inquiry…" : "Send inquiry"} <span>→</span></button>
                  <div className="privacy-note"><span>♢</span> Your information is handled securely.</div>
                </form>
              )}
            </section>
          </section>
          <section className="customer-assurance" aria-label="How SmartDesk works">
            <div><span className="assurance-number">01</span><span><b>Tell us what's on your mind</b><small>Share your question in a few simple steps.</small></span></div>
            <div><span className="assurance-number">02</span><span><b>We organise your inquiry</b><small>Your message is categorised for the right workflow.</small></span></div>
            <div><span className="assurance-number">03</span><span><b>Your team can follow up</b><small>Every valid inquiry is securely saved.</small></span></div>
          </section>
        </main>
      ) : (
        <main className="admin-page">
          {!token ? (
            <section className="login-layout admin-login-layout">
              <div className="login-story">
                <div className="eyebrow"><span className="eyebrow-line" /> PRIVATE OPERATIONS CONSOLE</div>
                <h1>Your team’s command<br /><em>centre.</em></h1>
                <p>A dedicated workspace for authorised team members to review customer requests, manage response progress and keep service operations organised.</p>
                <div className="login-trust"><span className="trust-icon">⌑</span><span><b>Private team access</b><small>Authorised workspace for support teams.</small></span></div>
              </div>
              <section className="login-card" aria-labelledby="workspace-title">
                <div className="admin-login-heading">
                  <div className="login-symbol">⌑</div>
                  <span className="admin-access-chip"><i /> RESTRICTED ACCESS</span>
                </div>
                <div className="card-kicker">ADMINISTRATOR SIGN-IN</div>
                <h2 id="workspace-title">Access your workspace</h2>
                <p>Sign in with your authorised team credentials.</p>
                <form className="customer-form" onSubmit={signIn} autoComplete="off">
                  <label>Admin email<input type="email" name="smartdesk-admin-email" required autoComplete="off" value={credentials.email} onChange={(event) => setCredentials({ ...credentials, email: event.target.value })} placeholder="admin@example.com" /></label>
                  <label>Password<input type="password" name="smartdesk-admin-password" required autoComplete="new-password" value={credentials.password} onChange={(event) => setCredentials({ ...credentials, password: event.target.value })} placeholder="Enter your password" /></label>
                  {error && <div className="error" role="alert">{error}</div>}
                  <button className="submit-button" type="submit" disabled={adminBusy}>{adminBusy ? "Signing in…" : "Open workspace"} <span>→</span></button>
                </form>
                <div className="admin-login-foot"><span>♢</span><span><b>Protected team access</b><small>Credentials are verified securely.</small></span></div>
              </section>
            </section>
          ) : (
            <div className="workspace-layout">
              <aside className="workspace-sidebar">
                <div className="sidebar-brand"><span className="brand-mark">✳</span><span>SmartDesk<small>ADMIN WORKSPACE</small></span></div>
                <div className="sidebar-label">WORKSPACE</div>
                <a className="sidebar-item current" href="#dashboard-summary" onClick={(event) => { event.preventDefault(); document.getElementById("dashboard-summary")?.scrollIntoView({ behavior: "smooth" }); }}><span>▦</span> Overview</a>
                <a className="sidebar-item" href="#category-analytics" onClick={(event) => { event.preventDefault(); document.getElementById("category-analytics")?.scrollIntoView({ behavior: "smooth" }); }}><span>◫</span> Analytics</a>
                <a className="sidebar-item" href="#conversation-list" onClick={(event) => { event.preventDefault(); document.getElementById("conversation-list")?.scrollIntoView({ behavior: "smooth" }); }}><span>☷</span> Conversations</a>
                <div className="sidebar-bottom"><div className="sidebar-secure"><span className="secure-dot" /><span><b>Workspace secure</b><small>Admin session active</small></span></div><button type="button" onClick={goToCustomerView}>← Customer portal</button><button type="button" onClick={signOut}>Sign out</button></div>
              </aside>

              <section className="workspace-main">
                <div className="workspace-heading">
                  <div><div className="eyebrow"><span className="eyebrow-line" /> CUSTOMER OPERATIONS</div><h1>Good afternoon.</h1><p>Here's what's happening with your customer conversations.</p></div>
                  <button className="refresh-button" type="button" onClick={() => void refreshInquiries(token)} disabled={refreshing}><span>↻</span> {refreshing ? "Refreshing…" : "Refresh data"}</button>
                </div>
                {error && <div className="error workspace-error" role="alert">{error}</div>}
                <section className="metric-grid" id="dashboard-summary" aria-label="Inquiry status summary">
                  <article className="metric-card metric-primary"><div className="metric-label">TOTAL INQUIRIES <span>↗</span></div><b>{summary.total}</b><small>All recorded conversations</small></article>
                  <article className="metric-card"><div className="metric-label">PENDING <span className="metric-dot pending-dot" /></div><b>{summary.byStatus.Pending}</b><small>Awaiting review</small></article>
                  <article className="metric-card"><div className="metric-label">OPEN <span className="metric-dot open-dot" /></div><b>{summary.byStatus.Open}</b><small>Ready for follow-up</small></article>
                  <article className="metric-card"><div className="metric-label">IN PROGRESS <span className="metric-dot progress-dot" /></div><b>{summary.byStatus["In Progress"]}</b><small>Being handled</small></article>
                  <article className="metric-card"><div className="metric-label">RESOLVED <span className="metric-dot resolved-dot" /></div><b>{summary.byStatus.Resolved}</b><small>Successfully completed</small></article>
                </section>

                <section className="insight-grid" aria-label="Inquiry processing summary">
                  <article className="insight-card ai-insight"><div className="insight-icon">✦</div><div><small>AI-ASSISTED RESPONSES</small><b>{summary.aiProcessed}</b><span>Successfully processed by AI</span></div></article>
                  <article className="insight-card fallback-insight"><div className="insight-icon">◷</div><div><small>SAVED WITHOUT AI</small><b>{summary.fallbackSaved}</b><span>Stored safely in standard mode</span></div></article>
                </section>

                <section className="analytics-card" id="category-analytics" aria-labelledby="analytics-title">
                  <div className="section-heading"><div><div className="card-kicker">WORKLOAD OVERVIEW</div><h2 id="analytics-title">Inquiry status</h2></div><span className="subtle-count">{summary.total} total</span></div>
                  <div className="analytics-list">{statusAnalytics.map((entry) => (
                    <div className="analytics-row" key={entry.label}><div className="analytics-label"><span>{entry.label}</span><b>{entry.count}</b></div><div className="analytics-track" role="img" aria-label={entry.label + ": " + entry.count + " inquiries"}><span style={{ width: ((entry.count / maxStatusCount) * 100) + "%" }} /></div></div>
                  ))}</div>
                </section>

                <section className="category-card" aria-label="Category overview for current page">
                  <div className="section-heading"><div><div className="card-kicker">INQUIRY ROUTING</div><h2>By category</h2></div><span className="subtle-count">Current page</span></div>
                  <div className="category-grid">{(["Sales", "Support", "General", "Complaint"] as Category[]).map((category) => (
                    <div className="category-stat" key={category}><span className={"category-symbol category-" + category.toLowerCase()}>{category === "Sales" ? "↗" : category === "Support" ? "✧" : category === "General" ? "◉" : "!"}</span><span><small>{category}</small><b>{items.filter((item) => item.category === category).length}</b></span></div>
                  ))}</div>
                </section>

                <section className="conversations-section" id="conversation-list">
                  <div className="conversations-heading"><div><div className="card-kicker">CUSTOMER INBOX</div><h2>Conversations</h2><p>Review messages and manage each inquiry's progress.</p></div><span className="inbox-count">{pagination.total} records</span></div>
                  <div className="source-filter-panel" aria-label="Filter inquiries by response type">
                    <div className="source-filter-heading">
                      <div><span className="card-kicker">QUICK FILTERS</span><b>View inquiries by response type</b></div>
                      <small>Counts reflect the current page</small>
                    </div>
                    <div className="source-filter-tabs" role="group" aria-label="Inquiry response filters">
                      <button className={"source-filter-button" + (sourceFilter === "all" ? " active" : "")} type="button" aria-pressed={sourceFilter === "all"} onClick={() => setSourceFilter("all")}>
                        <span className="source-filter-icon all-filter-icon">☷</span><span className="source-filter-copy"><b>All Inquiries</b><small>AI + standard</small></span><strong>{filteredItems.length}</strong>
                      </button>
                      <button className={"source-filter-button" + (sourceFilter === "ai" ? " active" : "")} type="button" aria-pressed={sourceFilter === "ai"} onClick={() => setSourceFilter("ai")}>
                        <span className="source-filter-icon ai-filter-icon">✦</span><span className="source-filter-copy"><b>AI-Assisted</b><small>AI response received</small></span><strong>{aiFilteredItems.length}</strong>
                      </button>
                      <button className={"source-filter-button" + (sourceFilter === "standard" ? " active" : "")} type="button" aria-pressed={sourceFilter === "standard"} onClick={() => setSourceFilter("standard")}>
                        <span className="source-filter-icon standard-filter-icon">◷</span><span className="source-filter-copy"><b>Without AI</b><small>Standard receipt</small></span><strong>{fallbackFilteredItems.length}</strong>
                      </button>
                    </div>
                  </div>
                  <div className="filter-toolbar" aria-label="Search and refine inquiries">
                    <div className="inquiry-search-control">
                      <label htmlFor="inquiry-search">Search inquiries</label>
                      <input id="inquiry-search" className="search-input" type="search" aria-label="Search customer inquiries" placeholder="Name, email or message…" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void refreshInquiries(token, 1, categoryFilter, statusFilter, searchTerm); } }} />
                    </div>
                    <button className="filter-search" type="button" onClick={() => void refreshInquiries(token, 1, categoryFilter, statusFilter, searchTerm)} disabled={refreshing}><span aria-hidden="true">⌕</span> Search</button>
                    <div className="filter-control-group">
                      <label htmlFor="inquiry-category">Category</label>
                      <select id="inquiry-category" aria-label="Filter by category" value={categoryFilter} onChange={(event) => { const value = event.target.value; setCategoryFilter(value); void refreshInquiries(token, 1, value, statusFilter, searchTerm); }}><option>All</option><option>Sales</option><option>Support</option><option>General</option><option>Complaint</option></select>
                    </div>
                    <div className="filter-control-group">
                      <label htmlFor="inquiry-status">Status</label>
                      <select id="inquiry-status" aria-label="Filter by status" value={statusFilter} onChange={(event) => { const value = event.target.value; setStatusFilter(value); void refreshInquiries(token, 1, categoryFilter, value, searchTerm); }}><option>All</option><option>Pending</option><option>Open</option><option>In Progress</option><option>Resolved</option></select>
                    </div>
                  </div>
                  <div className="inbox-groups">
                    <section className="inbox-group">
                      <div className="inbox-group-heading"><div><span className={"group-indicator " + (sourceFilter === "standard" ? "standard-indicator" : "ai-indicator")} /><h3>{sourceFilter === "all" ? "All inquiries" : sourceFilter === "ai" ? "AI-assisted inquiries" : "Inquiries saved without AI"}</h3></div><span>{sourceFilteredItems.length}</span></div>
                      {sourceFilteredItems.length === 0 ? <div className="empty-inbox">No inquiries match this filter on the current page. Try another filter or page.</div> : sourceFilteredItems.map((item) => (
                        <article className="inbox-record" key={item._id}>
                          <div className="record-main">
                            <div className="record-top"><b>{item.name}</b><span className={"record-tag " + (item.source === "ai" ? "ai-tag" : "standard-tag")}>{item.source === "ai" ? "AI RESPONSE" : item.source === "sample" ? "SAMPLE" : "SAVED WITHOUT AI"}</span><span className="record-category">{item.category}</span></div>
                            <small>{item.email} · {new Date(item.createdAt).toLocaleString()}</small>
                            <p>{item.message}</p>
                            <div className="record-response">{item.aiResponse}</div>
                            <button className="view-details" type="button" onClick={() => setSelectedInquiry(item)}>View conversation details →</button>
                          </div>
                          <label className="status-control"><small>STATUS</small><select aria-label={"Update status for inquiry from " + item.name} value={item.status} disabled={updatingId === item._id} onChange={(event) => void updateStatus(item._id, event.target.value as Status)}><option>Pending</option><option>Open</option><option>In Progress</option><option>Resolved</option></select></label>
                        </article>
                      ))}
                    </section>
                  </div>
                  <div className="pagination-controls"><button type="button" onClick={() => void refreshInquiries(token, page - 1)} disabled={refreshing || page <= 1}>← Previous</button><span>Page {pagination.page} of {pagination.totalPages}</span><button type="button" onClick={() => void refreshInquiries(token, page + 1)} disabled={refreshing || page >= pagination.totalPages}>Next →</button></div>
                </section>

                {selectedInquiry && (
                  <section className="detail-card" aria-labelledby="inquiry-detail-title">
                    <div className="section-heading"><div><div className="card-kicker">FULL CONVERSATION</div><h2 id="inquiry-detail-title">{selectedInquiry.name}</h2></div><button className="close-detail" type="button" onClick={() => setSelectedInquiry(null)}>Close ×</button></div>
                    <div className="detail-meta"><span>{selectedInquiry.email}</span><span>{selectedInquiry.category}</span><span>{selectedInquiry.status}</span><span>{new Date(selectedInquiry.createdAt).toLocaleString()}</span><span>{selectedInquiry.source === "ai" ? "AI processed" : "Standard / fallback"}</span></div>
                    <div className="detail-message"><small>CUSTOMER MESSAGE</small><p>{selectedInquiry.message}</p></div>
                    <div className="detail-response"><small>{selectedInquiry.source === "ai" ? "AI RESPONSE" : "STANDARD RECEIPT"}</small><p>{selectedInquiry.aiResponse}</p></div>
                  </section>
                )}
                <footer className="workspace-footer">SmartDesk AI <span>Customer operations workspace</span></footer>
              </section>
            </div>
          )}
        </main>
      )}
      <footer className="site-footer">© {new Date().getFullYear()} SmartDesk AI <span>Thoughtful support, powered by intelligence.</span></footer>
    </div>
  );
}
