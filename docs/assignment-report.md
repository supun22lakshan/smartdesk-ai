# SmartDesk AI — Assignment Technical Report

**Project:** SmartDesk AI — AI Customer Inquiry Assistant  
**Selected option:** Option A  
**Repository:** https://github.com/supun22lakshan/smartdesk-ai  
**Frontend:** https://smartdesk-ai-xi.vercel.app  
**Admin:** https://smartdesk-ai-xi.vercel.app/#admin  
**Backend:** https://smartdesk-ai-api-ii3m.onrender.com

## 1. Problem and solution
SmartDesk AI provides a customer inquiry form and an administrative workspace. A valid customer inquiry is sent to the backend AI service for a helpful response and classification into exactly one of Sales, Support, General or Complaint. The inquiry, response, category, status and timestamps are saved in MongoDB. If the provider is unavailable, the inquiry is still saved through a clearly labelled fallback path; fallback text is not presented as AI-generated content.

## 2. Technology and architecture
- **Frontend:** React, Vite and TypeScript. Responsive customer inquiry and admin interfaces.
- **Backend:** Node.js, Express and TypeScript REST API.
- **Database:** MongoDB with Mongoose.
- **AI:** Company-provided Sub2API-compatible MWAPI gateway, using model `claude-sonnet-4-6` and the OpenAI Responses API format.
- **Hosting:** Vercel frontend and Render backend.

The browser submits inquiries to the Express API. The backend validates the input, makes one authenticated AI request, validates the AI output, and persists the inquiry in MongoDB. Admin endpoints require authentication and retrieve/update saved records.

## 3. Database design and workflow
Inquiry records include customer details, inquiry message, AI response, category, status, source and timestamps. New records start with `Pending`. Admin users can browse and search inquiries, filter by category/status, and update status through the protected API. Status changes persist in MongoDB and remain after refresh.

## 4. AI integration
The API key is stored only as a backend environment variable (`SUB2API_API_KEY`) in Render or a private local `.env`. It is not included in frontend code or the public repository.

The backend sends one request to `POST /v1/responses` with model `claude-sonnet-4-6`, a concise instruction requiring JSON containing only `category` and `response`, and a bounded output token limit. Streaming is enabled; the server extracts completed/delta output text and validates the JSON against the exact four allowed categories. The request disables provider-side storage. Timeouts, quota/authentication errors and malformed output are handled without automatic retries. The application does not invent an AI answer when the provider fails.

A genuine deployed AI response was manually received and displayed for the order-tracking test inquiry. The response was classified as **Support**. This confirms that the supplied gateway configuration successfully completed at least one real request. The assistant correctly explained that it cannot directly inspect private order tracking systems.

## 5. Security and reliability
- API credentials and database secrets remain server-side.
- `.env` is ignored by Git; `.env.example` contains placeholders only.
- Helmet security headers and restricted CORS are configured.
- Zod validation and request size limits protect API inputs.
- Inquiry submissions and admin login are rate limited.
- Admin APIs require a signed, expiring JWT.
- Customer data responses use no-store caching.
- Provider requests have a timeout and no automatic retry.
- Fallback responses are clearly distinguished from genuine AI output.

## 6. Testing and verification
- Latest GitHub Actions workflow on `main`: successful.
- Dependency audit: successful.
- Production frontend/backend build: successful.
- Automated tests: successful. AI provider calls are mocked in CI and do not consume the limited live API quota.
- MongoDB inquiry persistence and admin review/status update workflow: verified in the deployed application; status changes persist after refresh.
- Render latest backend deployment: live.
- Vercel frontend: live.
- Live AI: one genuine provider-generated response was manually confirmed in the deployed customer interface.

## 7. Challenges and solutions
The initial gateway integration returned a successful HTTP status but the application could not extract the streamed output text. The response parser was updated to handle output-text delta and completed events, with automated tests covering the stream format. Safe diagnostics were added without logging API credentials or customer prompt contents. The final manual test confirmed that the real AI response is now displayed.

## 8. Limitations and future improvements
The assistant cannot access private order, billing or delivery systems unless connected to those business systems. It therefore provides guidance and recommends contacting the relevant support team rather than claiming to perform account-specific actions. Provider availability and remaining quota depend on the supplied account. Future improvements could include connecting verified order-management systems and adding role-based support-agent workflows.

## 9. Submission items
- Source code: public GitHub repository linked above.
- Working deployment: Vercel frontend and Render backend linked above.
- Setup instructions: repository README.
- Demo recording: to be recorded and included with the final submission.
