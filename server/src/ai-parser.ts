import { categories } from "./models.js";

export type AiResult = {
  category: (typeof categories)[number];
  response: string;
};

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
    Object.keys(value).length !== 2 ||
    !Object.hasOwn(value, "category") ||
    !Object.hasOwn(value, "response") ||
    typeof value.category !== "string" ||
    !categories.includes(value.category as (typeof categories)[number]) ||
    typeof value.response !== "string" ||
    value.response.trim().length < 3
  ) {
    throw new Error("AI provider returned an invalid response format.");
  }

  const response = value.response.trim().split(/\\s+/).slice(0, 100).join(" ").slice(0, 1200).trimEnd();
  if (response.length < 3) {
    throw new Error("AI provider returned an invalid response format.");
  }

  return {
    category: value.category as (typeof categories)[number],
    response,
  };
}
