import test from "node:test";
import assert from "node:assert/strict";
import { parseAiContent } from "./ai-parser.js";
import { requestAiCompletion, type AiClientConfig } from "./ai-client.js";

const config: AiClientConfig = {
  apiUrl: "https://api.example.test/v1/responses",
  apiKey: "test-key",
  model: "test-model",
  timeoutMs: 1000,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("accepts a valid Sales classification", () => {
  assert.deepEqual(
    parseAiContent(JSON.stringify({ category: "Sales", response: "Thanks for your interest." })),
    { category: "Sales", response: "Thanks for your interest." },
  );
});

test("normalizes fenced JSON and JSON surrounded by explanatory text", () => {
  const expected = { category: "Support", response: "Please share your order reference." };
  assert.deepEqual(parseAiContent(`\x60\x60\x60json
${JSON.stringify(expected)}
\x60\x60\x60`), expected);
  assert.deepEqual(parseAiContent(`Here is the requested result:
${JSON.stringify(expected)}
Thank you.`), expected);
});

test("keeps strict schema validation after extracting a JSON object", () => {
  assert.throws(
    () => parseAiContent(`Result: ${JSON.stringify({
      category: "Support",
      response: "We can help.",
      debug: "unexpected",
    })}`),
    /invalid response format/i,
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
  assert.throws(
    () => parseAiContent(JSON.stringify({ category: "Support", response: "We can help.", debug: "unexpected" })),
    /invalid response format/i,
  );
});

test("trims and caps the stored AI response at 1200 characters", () => {
  const parsed = parseAiContent(JSON.stringify({
    category: "General",
    response: `  ${"A".repeat(1500)}  `,
  }));
  assert.equal(parsed.response.length, 1200);
  assert.equal(parsed.response.startsWith("A"), true);
});

test("limits AI responses to at most 100 words", () => {
  const parsed = parseAiContent(JSON.stringify({
    category: "General",
    response: Array.from({ length: 150 }, (_, index) => `word${index + 1}`).join(" "),
  }));
  assert.equal(parsed.response.split(/\s+/).length, 100);
  assert.equal(parsed.response.endsWith("word100"), true);
});

test("sends one authenticated streaming Responses API request and parses its SSE result", async () => {
  let calls = 0;
  let requestUrl = "";
  let requestInit: RequestInit | undefined;
  const output = JSON.stringify({
    category: "Support",
    response: "Please share your order reference.",
  });
  const midpoint = Math.floor(output.length / 2);
  const events = [output.slice(0, midpoint), output.slice(midpoint)].map((delta) =>
    [
      "event: response.output_text.delta",
      `data: ${JSON.stringify({ type: "response.output_text.delta", delta })}`,
      "",
    ].join("\n"),
  );

  const result = await requestAiCompletion("Where is my order?", config, async (input, init) => {
    calls += 1;
    requestUrl = String(input);
    requestInit = init;
    return new Response([
      ...events,
      "event: response.completed",
      `data: ${JSON.stringify({ type: "response.completed", response: { status: "completed", output: [] } })}`,
      "",
      "",
    ].join("\n"), {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    });
  });

  assert.equal(calls, 1);
  assert.equal(requestUrl, config.apiUrl);
  assert.equal((requestInit?.headers as Record<string, string>).Authorization, "Bearer test-key");
  const body = JSON.parse(String(requestInit?.body));
  assert.equal(body.model, "test-model");
  assert.equal(body.input, "Where is my order?");
  assert.equal(body.stream, true);
  assert.equal(body.store, false);
  assert.deepEqual(result, {
    category: "Support",
    response: "Please share your order reference.",
  });
});

test("extracts completed output text when a stream has no usable delta text", async () => {
  const output = JSON.stringify({
    category: "Support",
    response: "Please share your order reference.",
  });
  const body = [
    "event: response.output_text.done",
    `data: ${JSON.stringify({ type: "response.output_text.done", text: output })}`,
    "",
    "event: response.completed",
    `data: ${JSON.stringify({ type: "response.completed", response: { status: "completed", output: [] } })}`,
    "",
    "",
  ].join("\\n");

  const result = await requestAiCompletion("Where is my order?", config, async () =>
    new Response(body, {
      status: 200,
      headers: { "Content-Type": "text/event-stream" },
    }),
  );

  assert.deepEqual(result, {
    category: "Support",
    response: "Please share your order reference.",
  });
});

test("does not call the provider when credentials are missing", async () => {
  let calls = 0;
  await assert.rejects(
    requestAiCompletion("Help", { ...config, apiKey: "" }, async () => {
      calls += 1;
      return jsonResponse({});
    }),
    (error: Error & { status?: number }) => error.status === 503,
  );
  assert.equal(calls, 0);
});

test("maps provider quota and authentication failures without retrying", async () => {
  for (const [status, expectedStatus] of [[429, 429], [401, 502], [403, 502]] as const) {
    let calls = 0;
    await assert.rejects(
      requestAiCompletion("Help", config, async () => {
        calls += 1;
        return jsonResponse({}, status);
      }),
      (error: Error & { status?: number }) => error.status === expectedStatus,
    );
    assert.equal(calls, 1);
  }
});

test("rejects malformed provider response bodies", async () => {
  await assert.rejects(
    requestAiCompletion("Help", config, async () => jsonResponse({ choices: [] })),
    /empty response|invalid response/i,
  );
});

test("maps provider timeouts to a gateway timeout", async () => {
  await assert.rejects(
    requestAiCompletion(
      "Help",
      { ...config, timeoutMs: 5 },
      (_input, init) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      }),
    ),
    (error: Error & { status?: number }) => error.status === 504,
  );
});

test("maps provider network failures to a gateway error without retrying", async () => {
  let calls = 0;
  await assert.rejects(
    requestAiCompletion("Help", config, async () => {
      calls += 1;
      throw new TypeError("network unavailable");
    }),
    (error: Error & { status?: number }) => error.status === 502,
  );
  assert.equal(calls, 1);
});

test("maps unreadable provider JSON to a gateway error", async () => {
  await assert.rejects(
    requestAiCompletion("Help", config, async () => new Response("not-json", {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })),
    (error: Error & { status?: number }) => error.status === 502,
  );
});

test("logs safe structured diagnostics for provider errors without exposing credentials", async () => {
  const originalWarn = console.warn;
  const logged: unknown[][] = [];
  console.warn = (...args: unknown[]) => {
    logged.push(args);
  };

  try {
    await assert.rejects(
      requestAiCompletion("Help", config, async () => jsonResponse({
        error: {
          type: "invalid_request_error",
          code: "model_not_found",
          message: "Model unavailable for key sk-1234567890abcdefgh",
        },
      }, 404)),
      (error: Error & { status?: number }) => error.status === 502,
    );
  } finally {
    console.warn = originalWarn;
  }

  const details = logged[0]?.[1] as Record<string, unknown>;
  assert.equal(details.status, 404);
  assert.equal(details.providerType, "invalid_request_error");
  assert.equal(details.providerCode, "model_not_found");
  assert.equal(typeof details.providerMessage, "string");
  assert.equal(String(details.providerMessage).includes("sk-1234567890abcdefgh"), false);
});
