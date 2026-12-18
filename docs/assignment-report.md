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
- Source label distinguishes AI-generated records from fallback/sample records.

## 4. Security and cost controls
- AI key is read only by the backend and must be stored in deployment secrets or the private server environment file.
- Helmet security headers, restricted CORS origin and no-store response caching for inquiry data.
- Request body size limit and Zod 4 validation; dependencies are checked by automated audit.
- Public inquiry endpoint limited to five submissions per IP per 15 minutes; admin login is rate limited.
- Admin endpoints require an eight-hour JWT signed with a server-only secret and verified issuer/admin identity.
- AI calls have a timeout, concise output limit and strict response validation. No automatic retry is performed, and provider failures are not replaced with fabricated AI responses.
- The assignment's limited API credit is protected by using one AI request per inquiry and mocked provider tests. Automated tests do not consume provider credit.

## 5. Automated verification
The latest GitHub Actions run for the current `main` commit completed successfully:
- Dependency installation: passed.
- `npm audit --audit-level=high`: passed; zero vulnerabilities reported by the audit.
- Production build (`npm run build`): passed.
- Automated test suite (`npm test`): **26 passed, 0 failed**.

The 26 tests cover AI JSON parsing, exact response keys and allowed category validation, response trimming/length limits, mocked provider success and network/timeout/quota/authentication/malformed-payload failures, safe API error mapping, inquiry input validation, admin login input bounds and permitted statuses. A MongoDB Memory Server integration test covers inquiry persistence, normalized email, mocked AI response handling, admin login/JWT access, unauthorized access rejection, persisted status updates, pagination and category search.

CI validates code, build, dependency audit and mocked automated tests. It does not prove that the external MWAPI account can access the configured model.

## 6. External integration and deployment verification
### Verified deployment state (19 December 2026)
- **Frontend:** https://smartdesk-ai-xi.vercel.app
- **Backend:** https://smartdesk-ai-api-ii3m.onrender.com
- **Database:** Render backend is connected to MongoDB. A submitted test inquiry was confirmed saved in the `smartdesk_ai.inquiries` collection.
- **Admin workflow:** Admin sign-in, inquiry listing, filters and status updates were verified; status changes persisted after refresh.
- **Backend deployment:** Render build and startup completed successfully; service reported live.
- **AI provider:** One controlled live inquiry was submitted. MWAPI returned HTTP 404 with `providerType: model_not_found` and the message that model `gpt-6.1-sol` is not supported by any configured account in the current key group. The inquiry was saved through fallback mode; the UI correctly indicated that AI was unavailable. This is not a successful AI integration test.

### Remaining external integration work
- Confirm the correct endpoint/request protocol and model access for the assignment-provided MWAPI key. The public MWAPI landing page demonstrates `POST /v1/messages`, while the current adapter sends OpenAI-compatible Chat Completions requests; the landing page does not publish enough request/response schema detail to safely change the adapter. See https://api.mwapi.dev/.
- Do not repeat live provider requests until the endpoint and model configuration are verified and a fresh approval is given. Automated tests use mocked fetch and do not consume provider credit.
- After provider compatibility is resolved, perform one approved verification and record a genuine AI-generated response in the demo.

The current public deployment, MongoDB persistence, admin workflow, production build, dependency audit and 26 automated tests are verified. The live AI provider integration remains blocked and must be described honestly in the submission until resolved.

## 7. Repository and CI
Source code and CI history: https://github.com/supun22lakshan/smartdesk-ai/tree/main  
Latest successful CI run: https://github.com/supun22lakshan/smartdesk-ai/actions/runs/50397054268
