import test from "node:test";
import assert from "node:assert/strict";
import { adminLoginSchema, inquiryInputSchema, statusInputSchema } from "./validation.js";

test("validates customer inquiry fields and trims input", () => {
  const parsed = inquiryInputSchema.parse({
    name: "  Alex Customer  ",
    email: "  ALEX@example.com  ",
    message: "  I would like more information.  ",
  });
  assert.equal(parsed.name, "Alex Customer");
  assert.equal(parsed.message, "I would like more information.");
});

test("rejects invalid email and too-short inquiry", () => {
  assert.equal(inquiryInputSchema.safeParse({
    name: "Alex",
    email: "not-an-email",
    message: "Need help",
  }).success, false);
});

test("enforces admin login input bounds", () => {
  assert.equal(adminLoginSchema.safeParse({ email: "admin@example.com", password: "secret" }).success, true);
  assert.equal(adminLoginSchema.safeParse({ email: "bad", password: "secret" }).success, false);
});

test("allows only supported inquiry statuses", () => {
  for (const status of ["Pending", "Open", "In Progress", "Resolved"]) {
    assert.equal(statusInputSchema.safeParse({ status }).success, true);
  }
  assert.equal(statusInputSchema.safeParse({ status: "Closed" }).success, false);
});
