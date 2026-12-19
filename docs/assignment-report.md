# SmartDesk AI — Assignment Technical Report

**Project:** SmartDesk AI — AI Customer Inquiry Assistant  
**Implementation branch:** `main` (the former `react-rebuild` branch is retained as a backup)  
**Stack:** React, Vite, TypeScript, Node.js, Express, MongoDB/Mongoose, Sub2API-compatible MWAPI gateway

## 1. Problem and solution
SmartDesk AI provides a customer inquiry form and an administrative workspace. A valid customer inquiry is sent to the server for AI classification and response, then saved to MongoDB with its category, response, status and timestamps. If the provider is unavailable, the inquiry is still saved using the clearly labelled fallback path; the application does not present fallback text as an AI-generated answer.

## 2. Architecture
- **Frontend:** React + TypeScript + Vite. Customer submission view and admin workspace are responsive.
- **Backend:** Express + TypeScript. REST endpoints validate requests, invoke the AI adapter, authenticate administrators and persist records.
- **Database:** MongoDB/Mongoose inquiry model stores name, email, message, category, AI response, status, source and timestamps.
- **AI gateway:** Server-side adapter configured for the company-provided Sub2API-compatible gateway, using the OpenAI Responses protocol at `/v1/responses` and the `claude-sonnet-4-6` model. Live compatibility with the newly supplied key remains to be verified once.

## 3. Main functionality
- Customer inquiry submission with client- and server-side field validation.
- One AI request per valid inquiry; category is restricted to Sales, Support, General or Complaint.
- Inquiry persistence with initial Pending status and automatic creation/update timestamps.
- Admin login and expiring JWT session.
- Admin inquiry list with text search across customer name, email, inquiry, AI response and category; category/status filters, manual refresh, expired-session handling and status updates (Pending, Open, In Progress, Resolved).
- Source label distinguishes AI-generated records from fallback/sample records.

## 4. Security and cost controls
- The Sub2API key is read only by the backend and must be stored in deployment secrets or a private local environment file.
- Helmet security headers, restricted CORS origin and no-store response caching for inquiry data.
- Request body size limit and Zod 4 validation; dependencies are checked by automated audit.
- Public inquiry endpoint limited to five submissions per IP per 15 minutes; admin login is rate limited.
- Admin endpoints require an eight-hour JWT signed with a server-only secret and verified issuer/admin identity.
- AI calls have a timeout, concise output limit and strict response validation. No automatic retry is performed, and provider failures are not replaced with fabricated AI responses.
- The assignment's limited API credit is protected by using one AI request per inquiry and mocked provider tests. Automated tests do not consume provider credit.

## 5. Automated verification
The previous `main` commit passed dependency installation, dependency audit, production build and 26 automated tests. This migration updates the mocked integration test to exercise the Responses API request/response shape. The new branch's CI run must pass before merging.

CI validates code, build, dependency audit and mocked automated tests. It does not prove that the external account can access the configured model.

## 6. External integration and deployment verification
### Previously verified deployment state (19 December 2026)
- **Frontend:** https://smartdesk-ai-xi.vercel.app
- **Backend:** https://smartdesk-ai-api-ii3m.onrender.com
- **Database:** Render backend is connected to MongoDB. A submitted test inquiry was confirmed saved in the `smartdesk_ai.inquiries` collection.
- **Admin workflow:** Admin sign-in, inquiry listing, filters and status updates were verified; status changes persisted after refresh.
- **Previous AI configuration:** The former key/configuration returned HTTP 404 with `model_not_found` for `gpt-6.1-sol`. The inquiry was saved through fallback mode; the UI correctly indicated that AI was unavailable. This did not prove a successful AI integration.

### New provider configuration
The company has supplied a new key and configuration:
- Provider identifier: `sub2api`
- Model and review model: `claude-sonnet-4-6`
- Base URL: `https://api.mwapi.dev/v1`
- Protocol: OpenAI Responses API (`POST /v1/responses`)
- Server secret name: `SUB2API_API_KEY`

The application now sends one non-streaming Responses API request per valid inquiry, with storage disabled in the request, and extracts text from the Responses output message. The result is still validated against the exact required JSON shape and allowed categories.

### Remaining verification
- CI must pass on this migration branch.
- Configure the new key directly in the Render service as `SUB2API_API_KEY`; never paste it into GitHub or the chat.
- After deployment and the key is securely configured, perform one controlled live AI verification only with explicit approval. Automated tests use mocked fetch and do not consume provider credit.
- Record the genuine AI workflow in the demo only after the live response is confirmed.

The existing frontend, backend, MongoDB persistence and admin workflow were previously verified. The new live AI integration must not be described as working until the controlled verification succeeds.

## 7. Repository and CI
Source code: https://github.com/supun22lakshan/smartdesk-ai
