# SmartDesk AI — Demo Recording Checklist

Choose the demo type that matches the behaviour actually verified at recording time.

## A. Full assignment demo (only after live AI is verified)

1. Show the public customer page at desktop width, then a mobile-width layout.
2. Submit one genuine test inquiry only after confirming the expected API credit cost and obtaining explicit approval.
3. Show the genuine AI-generated response and exactly one allowed category: Sales, Support, General, or Complaint.
4. Open the admin workspace and sign in using private admin credentials.
5. Show the saved inquiry, category, timestamp, response, and AI-processed source label.
6. Filter by category and status.
7. Show the initial Pending status, change it to In Progress, then Resolved; refresh to demonstrate persistence.
8. Show the API health endpoint and the latest GitHub Actions build and test checks passing.
9. Do not show API keys, MongoDB credentials, JWT secrets, or private environment settings.

## B. Honest technical walkthrough (if live AI is still unavailable)

1. Begin by stating that the deployed application, database persistence, and admin workflow are working, but live AI provider integration is currently blocked.
2. Show the customer inquiry form and submit a clearly identified test inquiry only if needed.
3. Show the visible AI-unavailable/fallback notice. Explain that the inquiry is still saved for the admin team.
4. Open the admin workspace and show the saved inquiry, category, timestamp, and fallback/source indication where available.
5. Demonstrate category/status filtering and a status update; refresh to show persistence.
6. Show the API health endpoint and the latest GitHub Actions build and test checks passing.
7. Clearly title and describe the recording as a fallback-mode technical walkthrough, not a completed live-AI demonstration.

## Integrity and security

- Never fabricate an AI response, category result, provider success, or database record.
- Never describe sample data or fallback output as a live AI result.
- Do not expose API keys, MongoDB credentials, JWT secrets, private admin credentials, or private environment settings.
- If the assignment requires a live AI demonstration, disclose that this requirement remains unverified until a genuine provider response has been observed.
