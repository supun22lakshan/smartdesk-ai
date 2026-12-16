# SMARTDESK AI

AI-powered customer inquiry assistant built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **MongoDB/Mongoose**, and an OpenAI-compatible AI gateway.

## Features
- Responsive customer inquiry interface.
- One AI request returns a concise response and exactly one category: Sales, Support, General, or Complaint.
- Successful AI responses are saved with status and timestamps.
- Admin sign-in, category/status/source filters, and status updates.
- Sample records are clearly distinguished from real AI-generated inquiries.
- Server-only API credentials, validation, timeout handling, and safe error messages.

## Requirements
Node.js 20.9+, npm, MongoDB, and an AI gateway key plus the exact model name enabled for your account.

## Local setup
1. Clone this repository and run `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Set `MONGODB_URI`, `AI_API_KEY`, `AI_MODEL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and a random `SESSION_SECRET` of at least 32 characters.
4. Confirm the gateway's exact chat-completions endpoint and authentication scheme. Defaults use `https://api.mwapi.dev/v1/chat/completions` with Bearer authentication; adjust `AI_CHAT_COMPLETIONS_PATH` if the provider specifies another route.
5. Run `npm run dev`, then open http://localhost:3000. Admin page: /admin.

## Sample data
Run `npm run seed` to insert clearly marked sample inquiries. Existing sample records are not duplicated.

## Checks
`npm run lint` · `npm run typecheck` · `npm run build`

## Security
Never commit `.env.local`, API keys, database credentials, or customer secrets. The AI key is used only by server-side code. Configure strong admin credentials and a unique session secret before deployment. Add persistent rate limiting and production-grade admin account management before public production use.

## Integration note
The AI gateway model name and request compatibility must be confirmed before live testing. If the provider is unavailable or returns invalid output, the application shows an error and does not save a fabricated AI reply.
