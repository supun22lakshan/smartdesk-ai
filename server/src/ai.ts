import { env } from "./config.js";
import { requestAiCompletion } from "./ai-client.js";

export { parseAiContent } from "./ai-parser.js";

export function askAi(message: string) {
  return requestAiCompletion(message, {
    apiUrl: `${env.SUB2API_BASE_URL.replace(/\/+$/, "")}/responses`,
    apiKey: env.SUB2API_API_KEY,
    model: env.SUB2API_MODEL,
    timeoutMs: env.AI_TIMEOUT_MS,
  });
}
