# SmartDesk AI

AI-powered customer inquiry assistant built with React, Vite, TypeScript, Express, MongoDB and the Sub2API-compatible MWAPI gateway.

## Architecture
- `client/`: responsive React customer portal and admin workspace.
- `server/`: Express API, AI orchestration, validation, authentication and persistence.
- MongoDB stores customer details, inquiry, AI response, category, status, source and timestamps. New inquiries start with the `Pending` status.

## Requirements
Node.js 20.19+, npm 10+, MongoDB, and the assignment-provided Sub2API key.

## Run locally
1. Install dependencies from the repository root: `npm install`.
2. Copy `.env.example` to `.env` at the repository root.
3. Set MongoDB connection, a random JWT secret (32+ characters), admin email/password (12+ characters), and the supplied API key in `.env`.
4. Start both apps with `npm run dev`.
5. Frontend: http://localhost:5173 ; API health: http://localhost:5000/api/health
6. Production build: `npm run build`.
7. Run automated tests: `npm test`.
8. Check dependency advisories: `npm audit --audit-level=high`.

Never commit `.env`, API keys, database credentials or production secrets.

## API
- `GET /api/health` — API and database health.
- `POST /api/auth/login` — admin login (rate limited).
- `POST /api/inquiries` — one AI classification/response request followed by MongoDB persistence.
- `GET /api/inquiries` — admin JWT-protected inquiry list.
- `PATCH /api/inquiries/:id/status` — admin JWT-protected status update.

## Security and quota controls
Automated AI adapter tests use a mocked `fetch` implementation; database integration tests use an isolated MongoDB Memory Server and mocked AI provider; they do not contact the live gateway and do not consume the assignment's API credit. A live provider request is intentionally kept out of CI and should be performed only once during final verification with the user's approval.

Zod 4 validates input; Helmet sets security headers; CORS is restricted to the configured client origin; API responses use no-store caching for customer data; inquiry submissions are rate limited to five per 15 minutes per IP; admin login is rate limited; admin routes require an eight-hour signed JWT. AI credentials stay on the server and are never exposed to Vite. The AI adapter makes one provider request per valid inquiry, limits generated output, applies a timeout, and does not fabricate responses when the provider is unavailable. Sample records must be clearly labelled and must never be presented as live AI results.

## Branch strategy
`main` is the active and default branch. The former `react-rebuild` branch is retained as a backup snapshot; new development and deployment should use `main`.

## Deployment

### API on Render
Keep the existing Render service and MongoDB connection. Configure these environment variables on the API service:
- `MONGODB_URI`: existing MongoDB connection string.
- `CLIENT_ORIGIN`: the deployed Vercel frontend origin (no trailing slash).
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: existing private admin credentials.
- `JWT_SECRET`: existing generated secret.
- `SUB2API_BASE_URL=https://api.mwapi.dev/v1`
- `SUB2API_API_KEY`: the new assignment-provided key (enter it directly in Render; never commit it).
- `SUB2API_MODEL=claude-sonnet-4-6`

Do not replace all Render environment variables. Add/update only the Sub2API variables and remove obsolete AI variables after confirming the new deployment is healthy. Never put any secret in GitHub files or frontend environment variables.

### Frontend on Vercel
The existing Vercel frontend does not need an AI key or provider configuration. Keep `VITE_API_URL` pointed at the Render API origin plus `/api`.

## AI gateway compatibility
The application uses the OpenAI Responses protocol at `POST https://api.mwapi.dev/v1/responses`, with the model `claude-sonnet-4-6`. It sends a single non-streaming request per valid inquiry and reads text from the Responses `output` message content. The server validates the returned JSON and accepts only the four assignment categories: Sales, Support, General, and Complaint. Automated tests mock the Responses API and do not make paid requests. Perform one controlled live verification only after the new key is saved securely and the user approves the test.

## Assignment documents
- `docs/assignment-report.md` — technical report draft with verification boundaries.
- `docs/demo-recording-checklist.md` — safe final demo recording sequence.

## Assignment completion checklist
- [x] React customer interface and admin workspace foundation.
- [x] Inquiry persistence model, searchable admin list, category/status filtering and status updates.
- [x] Server-side AI adapter with strict output validation and timeout.
- [x] Quota-conscious single-call design and request rate limiting.
- [x] Automated AI response parser and provider-failure tests.
- [x] MongoDB Memory Server integration test for inquiry persistence and admin review workflow.
- [ ] Controlled live Sub2API verification (only with approval).
- [x] Deployment: Vercel frontend, Render API and MongoDB persistence verified; admin status updates persist after refresh.
- [ ] Live AI verification: verify one genuine Claude Sonnet response through the supplied Sub2API key before claiming the integration is live.
- [ ] Demo recording and final submission: record the genuine AI workflow only after provider compatibility is resolved; otherwise clearly disclose the fallback limitation.
