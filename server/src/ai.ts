import { env } from "./config.js";
import { requestAiCompletion } from "./ai-client.js";

export { parseAiContent } from "./ai-parser.js";

export function askAi(message: string) {
  return requestAiCompletion(message, {
    apiUrl: env.AI_API_URL,
    apiKey: env.AI_API_KEY,
    model: env.AI_MODEL,
    timeoutMs: env.AI_TIMEOUT_MS,
  });
}
