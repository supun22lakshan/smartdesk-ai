# SmartDesk AI

AI-powered customer inquiry assistant built with React, Vite, TypeScript, Express, MongoDB and the MWAPI AI gateway.

## Architecture
- `client/`: responsive React customer portal and admin workspace.
- `server/`: Express API, AI orchestration, validation, authentication and persistence.
- MongoDB stores customer details, inquiry, AI response, category, status, source and timestamps.

## Requirements
Node.js 20+, npm 10+, MongoDB, and the MWAPI API key supplied for the assignment.

## Run locally
1. Install dependencies from the repository root: `npm install`.
2. Copy `.env.example` to `server/.env`.
3. Set MongoDB connection, a random JWT secret (32+ characters), admin email/password (12+ characters), and the supplied AI key in `server/.env`.
4. Start both apps with `npm run dev`.
5. Frontend: http://localhost:5173 ; API health: http://localhost:5000/api/health
6. Production build: `npm run build`.
7. Run automated tests: `npm test`.

Never commit `server/.env`, API keys, database credentials or production secrets.

## API
- `GET /api/health` — API and database health.
- `POST /api/auth/login` — admin login (rate limited).
- `POST /api/inquiries` — one AI classification/response request followed by MongoDB persistence.
- `GET /api/inquiries` — admin JWT-protected inquiry list.
- `PATCH /api/inquiries/:id/status` — admin JWT-protected status update.

## Security and quota controls
Zod validates input; Helmet sets security headers; CORS is restricted to the configured client origin; inquiry submissions are rate limited to five per 15 minutes per IP; admin login is rate limited; admin routes require an eight-hour signed JWT. AI credentials stay on the server and are never exposed to Vite. The AI adapter makes one provider request per valid inquiry, limits generated output, applies a timeout, and does not fabricate responses when the provider is unavailable. Sample records must be clearly labelled and must never be presented as live AI results.

## AI gateway compatibility
The configured endpoint is `https://api.mwapi.dev/v1/chat/completions` and the configured model is `gpt-6.1-sol`. The adapter currently expects an OpenAI-compatible Chat Completions response with `choices[0].message.content` containing JSON keys `category` and `response`. Confirm compatibility with a controlled live request before recording the AI demo. Do not run repeated tests: the assignment's API credit is limited.

## Assignment completion checklist
- [x] React customer interface and admin workspace foundation.
- [x] Inquiry persistence model, category/status filtering and status updates.
- [x] Server-side AI adapter with strict output validation and timeout.
- [x] Quota-conscious single-call design and request rate limiting.
- [x] Automated AI response parser tests.
- [ ] Full database-backed integration tests.
- [ ] Controlled MWAPI live verification (only with approval).
- [ ] Deployment, demo recording and final report.
