import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { Inquiry } from "./models.js";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

// Isolate the API configuration from any developer or deployment secrets.
process.env.NODE_ENV = "test";
process.env.PORT = "5001";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/smartdesk_test";
process.env.CLIENT_ORIGIN = "http://localhost:5173";
process.env.JWT_SECRET = "integration-test-secret-with-more-than-thirty-two-characters";
process.env.ADMIN_EMAIL = "admin@example.test";
process.env.ADMIN_PASSWORD = "integration-test-password-123";
process.env.SUB2API_API_KEY = "mock-integration-key";
process.env.SUB2API_MODEL = "mock-integration-model";
process.env.AI_TIMEOUT_MS = "5000";

const { app } = await import("./app.js");

test("persists Responses API inquiries and protects the admin review workflow", async () => {
  const mongo = await MongoMemoryServer.create({
    binary: { version: "7.0.14" },
  });
  const originalFetch = globalThis.fetch;
  let aiCalls = 0;
  let capturedUrl = "";
  let capturedBody: Record<string, unknown> | undefined;

  try {
    await mongoose.connect(mongo.getUri());

    globalThis.fetch = async (input, init) => {
      aiCalls += 1;
      capturedUrl = String(input);
      capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return new Response(JSON.stringify({
        id: "resp_test",
        object: "response",
        output: [{
          type: "message",
          role: "assistant",
          content: [{
            type: "output_text",
            text: JSON.stringify({
              category: "Support",
              response: "We can help you investigate this issue.",
            }),
          }],
        }],
      }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const health = await request(app).get("/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.body.database, "connected");

    const invalidInquiry = await request(app).post("/api/inquiries").send({
      name: "A",
      email: "not-an-email",
      message: "Too short",
    });
    assert.equal(invalidInquiry.status, 400);
    assert.equal(aiCalls, 0);

    const created = await request(app).post("/api/inquiries").send({
      name: "Test Customer",
      email: "CUSTOMER@example.test",
      message: "I need help with my recent order.",
    });
    assert.equal(created.status, 201);
    assert.equal(aiCalls, 1);
    assert.equal(capturedUrl, "https://api.mwapi.dev/v1/responses");
    assert.equal(capturedBody?.model, "mock-integration-model");
    assert.equal(capturedBody?.input, "I need help with my recent order.");
    assert.equal(capturedBody?.stream, false);
    assert.equal(capturedBody?.store, false);
    assert.equal(created.body.inquiry.category, "Support");
    assert.equal(created.body.inquiry.status, "Pending");
    assert.equal(created.body.inquiry.email, "customer@example.test");
    assert.equal(created.body.inquiry.source, "ai");

    const unauthenticated = await request(app).get("/api/inquiries");
    assert.equal(unauthenticated.status, 401);

    const login = await request(app).post("/api/auth/login").send({
      email: "admin@example.test",
      password: "integration-test-password-123",
    });
    assert.equal(login.status, 200);
    assert.equal(typeof login.body.token, "string");

    const listed = await request(app)
      .get("/api/inquiries")
      .set("Authorization", `Bearer ${login.body.token}`);
    assert.equal(listed.status, 200);
    assert.equal(listed.body.inquiries.length, 1);
    assert.equal(listed.body.inquiries[0]._id, created.body.inquiry._id);

    const updated = await request(app)
      .patch(`/api/inquiries/${created.body.inquiry._id}/status`)
      .set("Authorization", `Bearer ${login.body.token}`)
      .send({ status: "Resolved" });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.inquiry.status, "Resolved");

    const stored = await mongoose.connection.collection("inquiries").findOne({
      _id: new mongoose.Types.ObjectId(created.body.inquiry._id),
    });
    assert.equal(stored?.status, "Resolved");
    assert.equal(stored?.aiResponse, "We can help you investigate this issue.");

    // A provider outage must still persist the inquiry in fallback mode.
    globalThis.fetch = async () => new Response("provider unavailable", { status: 404 });
    const fallback = await request(app).post("/api/inquiries").send({
      name: "Fallback Customer",
      email: "fallback@example.test",
      message: "I would like to ask a general question about your service.",
    });
    assert.equal(fallback.status, 201);
    assert.equal(fallback.body.inquiry.source, "fallback");
    assert.equal(fallback.body.inquiry.category, "General");
    assert.match(fallback.body.inquiry.aiResponse, /received and saved/i);
    assert.equal(fallback.body.inquiry.status, "Pending");

    await Inquiry.insertMany(Array.from({ length: 22 }, (_, index) => ({
      name: `Page Record ${String(index + 1).padStart(2, "0")}`,
      email: `page-record-${index + 1}@example.test`,
      message: `This is a pagination test inquiry number ${index + 1}.`,
      category: index % 2 === 0 ? "Sales" : "Support",
      aiResponse: "Pagination test response.",
      status: "Pending",
      source: "fallback",
      createdAt: new Date(Date.now() + index * 1000),
      updatedAt: new Date(Date.now() + index * 1000),
    })));

    const firstPage = await request(app)
      .get("/api/inquiries")
      .set("Authorization", `Bearer ${login.body.token}`);
    assert.equal(firstPage.status, 200);
    assert.equal(firstPage.body.inquiries.length, 20);
    assert.equal(firstPage.body.pagination.page, 1);
    assert.equal(firstPage.body.pagination.limit, 20);
    assert.equal(firstPage.body.pagination.total, 24);
    assert.equal(firstPage.body.pagination.totalPages, 2);
    assert.equal(firstPage.body.summary.total, 24);
    assert.equal(firstPage.body.summary.aiProcessed, 1);
    assert.equal(firstPage.body.summary.fallbackSaved, 23);

    const secondPage = await request(app)
      .get("/api/inquiries?page=2&limit=20")
      .set("Authorization", `Bearer ${login.body.token}`);
    assert.equal(secondPage.status, 200);
    assert.equal(secondPage.body.inquiries.length, 4);
    assert.equal(secondPage.body.pagination.page, 2);

    const filteredPage = await request(app)
      .get("/api/inquiries?category=Sales&status=Pending&search=Page%20Record%2001")
      .set("Authorization", `Bearer ${login.body.token}`);
    assert.equal(filteredPage.status, 200);
    assert.equal(filteredPage.body.pagination.total, 1);
    assert.equal(filteredPage.body.inquiries[0].name, "Page Record 01");

    const categorySearch = await request(app)
      .get("/api/inquiries?search=Sales")
      .set("Authorization", `Bearer ${login.body.token}`);
    assert.equal(categorySearch.status, 200);
    assert.equal(categorySearch.body.pagination.total, 11);
    assert.ok(categorySearch.body.inquiries.every((item: { category: string }) => item.category === "Sales"));

    const invalidLimit = await request(app)
      .get("/api/inquiries?limit=51")
      .set("Authorization", `Bearer ${login.body.token}`);
    assert.equal(invalidLimit.status, 400);

    // A disconnected database must fail before contacting the AI provider.
    await mongoose.disconnect();
    const unavailable = await request(app).post("/api/inquiries").send({
      name: "Test Customer",
      email: "customer@example.test",
      message: "Please check my order status.",
    });
    assert.equal(unavailable.status, 503);
    assert.equal(aiCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
    await mongoose.disconnect();
    await mongo.stop();
  }
});
