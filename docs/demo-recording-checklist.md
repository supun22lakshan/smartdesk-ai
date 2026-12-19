# SmartDesk AI — Final Demo Recording Checklist

Record the actual deployed application. Keep the recording concise and ensure the text is readable.

## Full assignment demo

1. Open https://smartdesk-ai-xi.vercel.app and show the customer inquiry page at desktop width.
2. Briefly show the responsive layout at a mobile-sized viewport.
3. Demonstrate the genuine AI-generated response already verified in the deployed application. If a fresh live request is necessary to capture the workflow, make only one request and consider the limited assignment quota; do not repeatedly submit test inquiries.
4. Show the exact category displayed for the real response (Support in the verified order-tracking test).
5. Open the Admin workspace and sign in using private admin credentials (never show the password).
6. Show the saved inquiry, response, category, timestamp, and source label.
7. Demonstrate category/status filtering and the initial Pending status.
8. Change the inquiry status to In Progress or Resolved, refresh, and show that the change persists.
9. Briefly show the API health endpoint and the latest successful GitHub Actions checks.
10. Do not show API keys, MongoDB credentials, JWT secrets, Render environment values, or private admin credentials.

## Explanation points
- React/Vite frontend communicates with a Node.js/Express backend.
- The backend calls the company-provided AI gateway; the key is stored only in Render environment variables.
- The AI response is parsed and validated against Sales, Support, General and Complaint.
- MongoDB stores the inquiry, response, category, status and timestamps.
- Admin routes are protected and status changes persist.
- Automated tests mock the AI provider to avoid spending the limited live API quota.

## Integrity and security
- Show actual application behaviour only.
- Never fabricate an AI response, category, database record or provider success.
- Never describe sample data or fallback output as a live AI result.
- Do not expose secrets or personal customer information.
- If a live request is made during recording, clearly distinguish that real result from sample records.
