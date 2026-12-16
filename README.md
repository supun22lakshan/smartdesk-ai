# SmartDesk AI

AI-powered customer inquiry assistant built with React, Vite, TypeScript, Express, MongoDB and the MWAPI AI gateway.

## Architecture
- `client/`: responsive React customer portal and admin workspace.
- `server/`: Express API, AI orchestration, validation, authentication and persistence.
- MongoDB stores customer details, inquiry, AI response, category, status and timestamps.

## Requirements
Node.js 20+, npm 10+, MongoDB, MWAPI API key supplied for the assignment (model: `gpt-6.1-sol`).

## Run locally
1. Install: `npm install`
2. Copy `.env.example` to `server/.env`.
3. Configure MongoDB, a JWT secret (32+ characters), admin email/password (12+ characters), AI API key. The configured model defaults to `gpt-6.1-sol`.
4. Run both apps: `npm run dev`
5. Frontend: http://localhost:5173 ; API health: http://localhost:5000/api/health
6. Production build: `npm run build`

## API
- `GET /api/health` — health check
- `POST /api/auth/login` — admin login (rate limited)
- `POST /api/inquiries` — AI classify, respond and persist (rate limited)
- `GET /api/inquiries` — admin JWT protected inquiry list
- `PATCH /api/inquiries/:id/status` — admin JWT protected status update

## Security
Zod validates input; Helmet sets security headers; CORS is restricted to the configured client origin; public endpoints are rate limited; admin endpoints require an expiring JWT; AI credentials stay on the server and are never exposed to Vite. AI output is never fabricated when the provider is unavailable.

## AI compatibility
The adapter expects an OpenAI-compatible chat-completions response at the configured `AI_API_URL`, with `choices[0].message.content` containing JSON keys `category` and `response`. The configured base URL is `https://api.mwapi.dev/v1` and the chat-completions endpoint is `https://api.mwapi.dev/v1/chat/completions`. The configured model is `gpt-6.1-sol`. Confirm the gateway's current request/response compatibility with a controlled test before recording the live demo.

## Status
React/Express rebuild is under active implementation on `react-rebuild`. Live provider verification, full automated integration tests, deployment and demo recording remain to be completed and must not be represented as verified until tested.
