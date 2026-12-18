# SmartDesk AI

AI-powered customer inquiry assistant built with React, Vite, TypeScript, Express, MongoDB and the MWAPI AI gateway.

## Architecture
- `client/`: responsive React customer portal and admin workspace.
- `server/`: Express API, AI orchestration, validation, authentication and persistence.
- MongoDB stores customer details, inquiry, AI response, category, status, source and timestamps. New inquiries start with the `Pending` status.

## Requirements
Node.js 20.19+, npm 10+, MongoDB, and the MWAPI API key supplied for the assignment.

## Run locally
1. Install dependencies from the repository root: `npm install`.
2. Copy `.env.example` to `server/.env`.
3. Set MongoDB connection, a random JWT secret (32+ characters), admin email/password (12+ characters), and the supplied AI key in `server/.env`.
4. Start both apps with `npm run dev`.
5. Frontend: http://localhost:5173 ; API health: http://localhost:5000/api/health
6. Production build: `npm run build`.
7. Run automated tests: `npm test`.
8. Check dependency advisories: `npm audit --audit-level=high`.

Never commit `server/.env`, API keys, database credentials or production secrets.

## API
- `GET /api/health` — API and database health.
- `POST /api/auth/login` — admin login (rate limited).
- `POST /api/inquiries` — one AI classification/response request followed by MongoDB persistence.
- `GET /api/inquiries` — admin JWT-protected inquiry list.
- `PATCH /api/inquiries/:id/status` — admin JWT-protected status update.

## Security and quota controls
Automated AI adapter tests use a mocked `fetch` implementation; database integration tests use an isolated MongoDB Memory Server and mocked AI provider; they do not contact MWAPI and do not consume the assignment's API credit. A live provider request is intentionally kept out of CI and should be performed only once during final verification with approval.

Zod 4 validates input; Helmet sets security headers; CORS is restricted to the configured client origin; API responses use no-store caching for customer data; inquiry submissions are rate limited to five per 15 minutes per IP; admin login is rate limited; admin routes require an eight-hour signed JWT. AI credentials stay on the server and are never exposed to Vite. The AI adapter makes one provider request per valid inquiry, limits generated output, applies a timeout, and does not fabricate responses when the provider is unavailable. Sample records must be clearly labelled and must never be presented as live AI results.

## Branch strategy
`main` is the active and default branch. The former `react-rebuild` branch is retained as a backup snapshot; new development and deployment should use `main`.

## Deployment

### API on Render
The repository includes `render.yaml` for the Express API. Create a new Blueprint from this repository and select the `main` branch. Supply the prompted environment values:
- `MONGODB_URI`: MongoDB connection string.
- `CLIENT_ORIGIN`: the deployed Vercel frontend origin (no trailing slash).
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: private admin credentials.
- `AI_API_KEY`: the assignment-provided MWAPI key.

Render generates the JWT secret. Do not put any secret in GitHub files or frontend environment variables.

### Frontend on Vercel
Import the same repository and select `main`. Set the project root directory to `client`, framework preset to Vite, build command to `npm run build`, output directory to `dist`, and environment variable `VITE_API_URL` to the Render API origin plus `/api`. After the first frontend deployment, set the Render `CLIENT_ORIGIN` to the exact Vercel site origin and redeploy the API.

## AI gateway compatibility
The configured endpoint is `https://api.mwapi.dev/v1/chat/completions` and the configured model is `gpt-6.1-sol`. The adapter currently expects an OpenAI-compatible Chat Completions response with `choices[0].message.content` containing JSON keys `category` and `response`. Confirm compatibility with a controlled live request before recording the AI demo. Do not run repeated tests: the assignment's API credit is limited.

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
- [ ] Controlled MWAPI live verification (only with approval).
- [x] Deployment: Vercel frontend, Render API and MongoDB persistence verified; admin status updates persist after refresh.
- [ ] Live MWAPI AI verification: blocked by the provider returning `model_not_found` for the configured model in the supplied key group. Do not claim the AI integration is live until a genuine response is verified.
- [ ] Demo recording and final submission: record the genuine AI workflow only after provider compatibility is resolved; otherwise clearly disclose the fallback limitation.
