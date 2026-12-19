import { categories } from "./models.js";

export type AiResult = {
  category: (typeof categories)[number];
  response: string;
};

function extractJsonCandidate(raw: string): string {
  const text = raw.trim().replace(/^\uFEFF/, "");
  const fenced = text.match(/^\x60\x60\x60(?:json)?\s*([\s\S]*?)\s*\x60\x60\x60$/i);
  if (fenced?.[1]) return fenced[1].trim();

  // Some model gateways prepend a short sentence or wrap JSON in a code block.
  // Extract one balanced object, while respecting braces inside JSON strings.
  for (let start = text.indexOf("{"); start !== -1; start = text.indexOf("{", start + 1)) {
    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let index = start; index < text.length; index += 1) {
      const character = text[index];

      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (character === "\\") {
          escaped = true;
        } else if (character === '"') {
          inString = false;
        }
        continue;
      }

      if (character === '"') {
        inString = true;
      } else if (character === "{") {
        depth += 1;
      } else if (character === "}") {
        depth -= 1;
        if (depth === 0) {
          const candidate = text.slice(start, index + 1);
          try {
            JSON.parse(candidate);
            return candidate;
          } catch {
            break;
          }
        }
      }
    }
  }

  return text;
}

export function parseAiContent(raw: unknown): AiResult {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    throw new Error("AI provider returned an empty response.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJsonCandidate(raw));
  } catch {
    throw new Error("AI provider returned invalid JSON.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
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
