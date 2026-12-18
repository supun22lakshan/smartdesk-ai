import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

// Keep this test isolated from developer and deployment credentials.
process.env.NODE_ENV = "test";
process.env.PORT = "5002";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/smartdesk_security_test";
process.env.CLIENT_ORIGIN = "https://smartdesk.example.test";
process.env.JWT_SECRET = "security-test-secret-with-more-than-thirty-two-characters";
process.env.ADMIN_EMAIL = "admin@example.test";
process.env.ADMIN_PASSWORD = "security-test-password-123";
process.env.AI_API_KEY = "";
process.env.AI_MODEL = "mock-security-model";

const { app } = await import("./app.js");

test("sets baseline security and private-response headers", async () => {
  const response = await request(app)
    .get("/api/health")
    .set("Origin", "https://smartdesk.example.test");

  assert.equal(response.headers["x-content-type-options"], "nosniff");
  assert.equal(response.headers["cache-control"], "no-store");
  assert.equal(response.headers["access-control-allow-origin"], "https://smartdesk.example.test");
});

test("does not allow an unconfigured browser origin", async () => {
  const response = await request(app)
    .get("/api/health")
    .set("Origin", "https://untrusted.example.test");

  assert.equal(response.headers["access-control-allow-origin"], undefined);
});

test("rejects malformed inquiry payloads before contacting the AI provider", async () => {
  const response = await request(app)
    .post("/api/inquiries")
    .send({ name: "A", email: "not-an-email", message: "short" });

  assert.equal(response.status, 400);
  assert.equal(response.body.message, "Invalid request data.");
});

test("returns a consistent JSON 404 for unknown API routes", async () => {
  const response = await request(app).get("/api/does-not-exist");

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, { message: "Route not found." });
});
