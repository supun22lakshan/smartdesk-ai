# SmartDesk AI — Production Readiness Audit

Audit target: `main` branch after PR #5 (fallback persistence and dashboard).

## Verified by source inspection

- React/Vite client and Express/TypeScript API are separated into workspaces.
- The AI adapter is server-side; the Vite client does not read the provider key.
- Inquiry input and status updates are validated with Zod.
- Inquiry records have constrained category, status and source values, plus timestamps and indexes.
- Admin inquiry listing and status updates require a signed JWT.
- Helmet, restrictive CORS, JSON body size limit, inquiry/login rate limits and no-store response headers are configured.
- Provider requests have a timeout and the adapter is designed for a single request without automatic retries.
- Provider errors are converted to fallback persistence for valid inquiries.
- Tests mock provider fetch calls and use an isolated in-memory MongoDB; no live MWAPI call is required for CI.
- Render Blueprint defines server-only secrets and Vercel API URL configuration is documented.

## Findings to address or verify

### High priority — provider compatibility remains unverified
The adapter currently sends an OpenAI Chat Completions request to `AI_API_URL`, with `model` and `messages`, and expects `choices[0].message.content` to contain JSON with exactly `category` and `response`. The repository does not establish that the company's MWAPI route/model supports this exact contract. The previously observed HTTP 404 is not enough to identify whether the path, model route, provider selection, or account entitlement is responsible. Do not change the endpoint or make live calls until an official provider example/documentation is available and a single controlled test is approved.

### Medium priority — inquiry list cap and dashboard totals
The admin API returns at most 200 inquiries and does not return a database total count or pagination metadata. The dashboard labels the number of loaded records as the total, so the figures become misleading after 200 records. Add server-side pagination and a true count, then update the UI and tests.

### Medium priority — session storage threat model
The admin JWT is stored in `sessionStorage`. This avoids persistence across browser sessions but remains readable by same-origin JavaScript. Review the frontend's XSS surface and consider a secure, HttpOnly, SameSite cookie architecture if the assignment's deployment model supports it. Do not migrate authentication storage without end-to-end CSRF/CORS design and tests.

### Medium priority — startup password hashing
The admin password hash is generated synchronously at module load. This is not a functional failure, but can block startup briefly. Consider asynchronous initialization or pre-hashing a configured password if startup behavior warrants it.

### Medium priority — operational health visibility
The health endpoint reports database readiness only. It intentionally does not prove provider availability. Keep it that way unless a non-billable provider metadata/health endpoint is documented. Expose configuration presence only as safe booleans if needed; never expose key values.

### Verification still required
- Run the full CI workflow on this audit branch and confirm build, tests and dependency audit.
- Review all UI components/styles and the remaining deployment/workflow files.
- Verify Vercel production deployment is serving the latest merged frontend commit.
- Confirm the rotated provider key is not committed or exposed in frontend variables.
- Complete MWAPI compatibility verification only after official integration guidance is available and the user explicitly approves one live request.

## Safety and deployment boundary

No production environment variables were changed. No live AI provider request was made. Do not put provider keys, MongoDB credentials, admin passwords or JWT secrets in source control, screenshots, chat messages or Vite-prefixed variables.
