import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { getApiErrorResponse } from "./error-response.js";

test("maps validation failures to a safe 400 response", () => {
  const error = z.object({ email: z.string().email() }).safeParse({ email: "bad" });
  assert.equal(error.success, false);
  if (error.success) return;
  assert.deepEqual(getApiErrorResponse(error.error), {
    status: 400,
    message: "Invalid request data.",
  });
});

test("maps malformed JSON to a safe 400 response", () => {
  assert.deepEqual(getApiErrorResponse({
    type: "entity.parse.failed",
    message: "Unexpected token",
  }), {
    status: 400,
    message: "Malformed JSON request.",
  });
});

test("preserves expected upstream and rate-limit statuses", () => {
  for (const status of [429, 502, 503, 504]) {
    assert.deepEqual(
      getApiErrorResponse(Object.assign(new Error("Safe client message"), { status })),
      { status, message: "Safe client message" },
    );
  }
});

test("hides unexpected internal error details from clients", () => {
  assert.deepEqual(getApiErrorResponse(new Error("database credentials leaked")), {
    status: 500,
    message: "Unexpected server error. Please try again.",
    logMessage: "database credentials leaked",
  });
});
