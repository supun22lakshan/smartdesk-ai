import test from "node:test";
import assert from "node:assert/strict";
import { parseAiContent } from "./ai-parser.js";

test("accepts a valid Sales classification", () => {
  assert.deepEqual(
    parseAiContent(JSON.stringify({ category: "Sales", response: "Thanks for your interest." })),
    { category: "Sales", response: "Thanks for your interest." },
  );
});

test("accepts only the four required categories", () => {
  for (const category of ["Sales", "Support", "General", "Complaint"]) {
    assert.equal(parseAiContent(JSON.stringify({ category, response: "We can help." })).category, category);
  }
  assert.throws(
    () => parseAiContent(JSON.stringify({ category: "Billing", response: "We can help." })),
    /invalid response format/i,
  );
});

test("rejects malformed or incomplete provider output", () => {
  assert.throws(() => parseAiContent("not-json"), /invalid json/i);
  assert.throws(() => parseAiContent(""), /empty response/i);
  assert.throws(
    () => parseAiContent(JSON.stringify({ category: "Support", response: " " })),
    /invalid response format/i,
  );
});

test("trims and caps the stored AI response", () => {
  const parsed = parseAiContent(JSON.stringify({
    category: "General",
    response: `  ${"A".repeat(1500)}  `,
  }));
  assert.equal(parsed.response.length, 1200);
  assert.equal(parsed.response.startsWith("A"), true);
});
