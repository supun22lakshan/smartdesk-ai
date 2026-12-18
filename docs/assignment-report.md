# SmartDesk AI — Assignment Technical Report

**Project:** SmartDesk AI — AI Customer Inquiry Assistant  
**Implementation branch:** `main` (the former `react-rebuild` branch is retained as a backup)  
**Stack:** React, Vite, TypeScript, Node.js, Express, MongoDB/Mongoose, MWAPI gateway

## 1. Problem and solution
SmartDesk AI provides a customer inquiry form and an administrative workspace. A valid customer inquiry is sent to the server, classified into exactly one required category (Sales, Support, General or Complaint), answered by the configured AI provider, and saved to MongoDB with its status and timestamps.

## 2. Architecture
- **Frontend:** React + TypeScript + Vite. Customer submission view and admin workspace are responsive.
- **Backend:** Express + TypeScript. REST endpoints validate requests, invoke the AI adapter, authenticate administrators and persist records.
- **Database:** MongoDB/Mongoose inquiry model stores name, email, message, category, AI response, status, source and timestamps.
- **AI gateway:** Server-side OpenAI-compatible Chat Completions adapter configured for the assignment's MWAPI endpoint and model.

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
GitHub Actions runs a production TypeScript/Vite build, a high-severity dependency audit and the server test suite. The suite includes a MongoDB Memory Server integration test covering inquiry creation/persistence, normalized email, mocked AI response handling, admin login/JWT access, unauthorized access rejection and persisted status updates. Unit tests cover AI JSON parsing, exact response keys and allowed category validation, response trimming/length limits, provider network/timeout/quota/authentication failures, malformed provider payloads, safe API error mapping, inquiry input validation, admin login input bounds and permitted statuses. The latest completed CI run passed all 24 tests and the dependency audit reported zero vulnerabilities.

**CI verification boundary:** GitHub Actions runs the production build and automated tests on each branch update. The latest verified run (18 December 2026) passed the production build, high-severity dependency audit and all 24 tests. A passing CI run verifies compilation and automated tests; it does not verify external MongoDB or MWAPI connectivity.

## 6. External integration and deployment verification
The following must be completed before this report is treated as the final live-system verification:
- Configure a MongoDB connection string in the private Render environment.
- Configure the assignment-provided MWAPI key privately and perform one controlled live AI request after approval.
- Confirm the MWAPI gateway accepts the configured Chat Completions endpoint and response format.
- Deploy the API to Render and the React client to Vercel; set the exact frontend origin and API URL.
- Demonstrate a real inquiry saved to MongoDB and an admin status update.

No live AI call, database connection, or public deployment is claimed by this report until those checks have actually passed.

## 7. Repository
Source code and CI history: https://github.com/supun22lakshan/smartdesk-ai/tree/main
