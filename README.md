# SmartDesk AI

AI-powered customer inquiry assistant built with React, Vite, TypeScript, Express, MongoDB/Mongoose and the company-provided Sub2API-compatible MWAPI gateway.

## Architecture
- `client/`: responsive React customer portal and admin workspace.
- `server/`: Express API, AI orchestration, validation, authentication and persistence.
- MongoDB stores customer details, inquiry, AI response, category, status, source and timestamps. New inquiries start with `Pending`.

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
Automated AI adapter tests use mocked fetch; database integration tests use an isolated MongoDB Memory Server and mocked AI provider. They do not contact the live gateway or consume the assignment's API credit. A live provider request is not part of CI.

Zod 4 validates input; Helmet sets security headers; CORS is restricted to the configured client origin; API responses use no-store caching for customer data; inquiry submissions are rate limited to five per 15 minutes per IP; admin login is rate limited; admin routes require an eight-hour signed JWT. AI credentials stay on the server and are never exposed to Vite. The AI adapter makes one provider request per valid inquiry, limits generated output, applies a timeout, and does not fabricate responses when the provider is unavailable. Sample records must be clearly labelled and must never be presented as live AI results.

## Branch strategy
`main` is the active and default branch. The former `react-rebuild` branch is retained as a backup snapshot; new development and deployment should use `main`.

## Deployment

### API on Render
- Backend: https://smartdesk-ai-api-ii3m.onrender.com
- Keep the existing Render service and MongoDB connection.
- Configure `MONGODB_URI`, `CLIENT_ORIGIN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `JWT_SECRET`, `SUB2API_BASE_URL=https://api.mwapi.dev/v1`, `SUB2API_API_KEY`, and `SUB2API_MODEL=claude-sonnet-4-6`.
- Enter secrets directly in Render. Never commit them or put them in frontend variables.

### Frontend on Vercel
- Customer app: https://smartdesk-ai-xi.vercel.app
- Admin workspace: https://smartdesk-ai-xi.vercel.app/#admin
- Keep `VITE_API_URL` pointed at the Render API origin plus `/api`. The frontend does not need an AI key.

## AI gateway integration
The backend sends one authenticated request to `POST https://api.mwapi.dev/v1/responses` using model `claude-sonnet-4-6` and the OpenAI Responses API format. Streaming is enabled; the server extracts text from output-text delta/completed events, validates the returned JSON and accepts only Sales, Support, General or Complaint. The request disables provider-side storage, uses a bounded output size and has a timeout. Provider errors and invalid output are handled without automatic retries or fabricated AI responses.

A genuine deployed AI response was received during the final manual verification, with the inquiry classified as Support. The customer-facing page displayed the AI-generated response. Further live requests should be avoided unless specifically needed because the assignment quota is limited.

## Verification
- GitHub Actions on the latest `main` commit: passed.
- Dependency audit: passed.
- Production build: passed.
- Automated tests: passed (provider calls mocked; no paid quota used).
- Render latest deployment: live.
- MongoDB persistence and admin inquiry/status workflow were previously verified, including status persistence after refresh.
- Live AI: one genuine provider-generated response was manually confirmed in the deployed customer UI.

## Assignment submission checklist
- [x] React customer inquiry interface and admin workspace.
- [x] Real backend-only AI response and strict four-category classification.
- [x] MongoDB inquiry persistence with Pending status and timestamps.
- [x] Admin inquiry list, search/filter and status updates.
- [x] Input validation, provider timeout/error handling and secret protection.
- [x] `.env.example` and `.gitignore`.
- [x] Automated mocked-provider tests, database workflow tests, dependency audit and production build.
- [x] Deployed frontend, backend and MongoDB connection.
- [x] Genuine live AI response manually verified.
- [ ] Final screen recording.
- [x] README and technical report.

## Known limitations
The AI assistant cannot access a company's private order, billing or delivery systems. It provides general guidance and directs customers to the relevant support team rather than claiming to perform actions it cannot perform. Provider availability and remaining quota depend on the supplied account.
