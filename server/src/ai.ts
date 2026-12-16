import { env } from "./config.js";
import { categories } from "./models.js";

type AiResult = { category: (typeof categories)[number]; response: string };

export function parseAiContent(raw: unknown): AiResult {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    throw new Error("AI provider returned an empty response.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("AI provider returned invalid JSON.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("AI provider returned an invalid response format.");
  }

  const value = parsed as Record<string, unknown>;
  if (
    typeof value.category !== "string" ||
    !categories.includes(value.category as (typeof categories)[number]) ||
    typeof value.response !== "string" ||
    value.response.trim().length < 3
  ) {
    throw new Error("AI provider returned an invalid response format.");
  }

  return {
    category: value.category as (typeof categories)[number],
    response: value.response.trim().slice(0, 1200),
  };
}

export async function askAi(message: string): Promise<AiResult> {
  if (!env.AI_API_KEY || !env.AI_MODEL) {
    throw Object.assign(
      new Error("AI service is not configured. Set AI_API_KEY and AI_MODEL on the server."),
      { status: 503 },
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.AI_TIMEOUT_MS);

  try {
    const response = await fetch(env.AI_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.AI_API_KEY}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: env.AI_MODEL,
        temperature: 0.2,
        max_tokens: 250,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You are SmartDesk AI. Classify the customer inquiry into exactly one category: ${categories.join(", ")}. Return only a valid JSON object with keys "category" and "response". The response must be helpful, empathetic, factual and no more than 100 words. Never invent company policies, prices, order details or completed actions. If uncertain, use General.`,
          },
          { role: "user", content: message },
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw Object.assign(new Error("AI quota or rate limit reached. Try again later."), { status: 429 });
      }
      if (response.status === 401 || response.status === 403) {
        throw Object.assign(new Error("AI provider authentication failed. Check the server configuration."), { status: 502 });
      }
      throw Object.assign(new Error("AI provider is temporarily unavailable."), { status: 502 });
    }

    const data = await response.json() as {
      choices?: { message?: { content?: unknown } }[];
    };
    const content = data.choices?.[0]?.message?.content;
    return parseAiContent(content);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw Object.assign(new Error("AI request timed out. Please try again later."), { status: 504 });
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
