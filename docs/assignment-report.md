# SmartDesk AI — Assignment Technical Report

**Project:** SmartDesk AI — AI Customer Inquiry Assistant  
**Implementation branch:** `main` (the former `react-rebuild` branch is retained as a backup)  
**Stack:** React, Vite, TypeScript, Node.js, Express, MongoDB/Mongoose, MWAPI gateway

## 1. Problem and solution
SmartDesk AI provides a customer inquiry form and an administrative workspace. A valid customer inquiry is sent to the server for AI classification and response, then saved to MongoDB with its category, response, status and timestamps. If the provider is unavailable, the inquiry is still saved using the clearly labelled fallback path; the application does not present fallback text as an AI-generated answer.

## 2. Architecture
- **Frontend:** React + TypeScript + Vite. Customer submission view and admin workspace are responsive.
- **Backend:** Express + TypeScript. REST endpoints validate requests, invoke the AI adapter, authenticate administrators and persist records.
- **Database:** MongoDB/Mongoose inquiry model stores name, email, message, category, AI response, status, source and timestamps.
- **AI gateway:** Server-side adapter currently configured for the assignment-provided MWAPI endpoint and model, using an OpenAI-compatible Chat Completions request/response contract. Live compatibility remains unverified.

## 3. Main functionality
- Customer inquiry submission with client- and server-side field validation.
- One AI request per valid inquiry; category is restricted to Sales, Support, General or Complaint.
- Inquiry persistence with initial Pending status and automatic creation/update timestamps.
- Admin login and expiring JWT session.
- Admin inquiry list with text search across customer name, email, inquiry, AI response and category; category/status filters, manual refresh, expired-session handling and status updates (Pending, Open, In Progress, Resolved).
- Source label distinguishes AI-generated records from sample records.

## 4. Security and cost controls
- AI key is read only by the backend and must be stored in deployment secrets or the private server environment file.
- Helmet security headers, restricted CORS origin and no-store response caching for inquiry data.
- Request body size limit and Zod 4 validation; MongoDB/Mongoose upgraded to patched major releases after dependency audit.
- Public inquiry endpoint limited to five submissions per IP per 15 minutes; admin login is rate limited.
- Admin endpoints require an eight-hour JWT signed with a server-only secret and verified issuer/admin identity.
- AI calls have a timeout, concise output limit and strict response validation. No automatic retry is performed, and provider failures are not replaced with fabricated AI responses.
- The assignment's limited API credit is protected by using one AI request per inquiry and non-AI automated tests.

## 5. Automated verification
GitHub Actions runs a production TypeScript/Vite build, a high-severity dependency audit and the server test suite. The current suite contains 26 test cases, including a MongoDB Memory Server integration test covering inquiry creation/persistence, normalized email, mocked AI response handling, admin login/JWT access, unauthorized access rejection, persisted status updates, pagination and category search. Unit tests cover AI JSON parsing, exact response keys and allowed category validation, response trimming/length limits, provider network/timeout/quota/authentication failures, malformed provider payloads, safe API error mapping, inquiry input validation, admin login input bounds and permitted statuses. The latest confirmed successful CI run passed the earlier 24-test suite and reported zero high-severity dependency vulnerabilities; CI for the expanded 26-test suite is pending.

**CI verification boundary:** GitHub Actions runs the production build and automated tests on each branch update. The latest confirmed successful run (18 December 2026) passed the production build, high-severity dependency audit and the earlier 24-test suite. The expanded 26-test suite is awaiting its CI result. A passing CI run verifies compilation and automated tests; it does not verify external MongoDB or MWAPI connectivity.

## 6. External integration and deployment verification
### Verified deployment state (19 December 2026)
- **Frontend:** https://smartdesk-ai-xi.vercel.app
- **Backend:** https://smartdesk-ai-api-ii3m.onrender.com
- **Database:** Render backend is connected to MongoDB. A submitted test inquiry was confirmed saved in the `smartdesk_ai.inquiries` collection.
- **Admin workflow:** Admin sign-in, inquiry listing, filters and status updates were verified; status changes persisted after refresh.
- **AI provider:** One controlled live inquiry was submitted. MWAPI returned HTTP 404 with `providerType: model_not_found` and the message that model `gpt-6.1-sol` is not supported by any configured account in the current key group. The inquiry was saved through fallback mode; the UI correctly indicated that AI was unavailable. This is not a successful AI integration test.

### Remaining external integration work
- Confirm the correct endpoint/request protocol and model access for the assignment-provided MWAPI key. The public MWAPI landing page demonstrates `POST /v1/messages`, while the current adapter sends OpenAI-compatible Chat Completions requests; the landing page does not publish enough request/response schema detail to safely change the adapter. See https://api.mwapi.dev/.
- Do not repeat live provider requests until the endpoint and model configuration are verified. Automated tests use mocked fetch and do not consume provider credit.
- After provider compatibility is resolved, perform a single approved verification and record a genuine AI-generated response in the demo.

The current public deployment, MongoDB persistence and admin workflow are verified. The live AI provider integration remains blocked and must be described honestly in the submission until resolved.

## 7. Repository
Source code and CI history: https://github.com/supun22lakshan/smartdesk-ai/tree/main
