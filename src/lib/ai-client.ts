import { z } from "zod";
import { INQUIRY_CATEGORIES } from "@/lib/constants";
const resultSchema = z.object({ category: z.enum(INQUIRY_CATEGORIES), response: z.string().min(2).max(2000) });
export async function generateInquiryReply(message: string) {
 const { AI_API_KEY, AI_MODEL, AI_BASE_URL, AI_CHAT_COMPLETIONS_PATH, AI_TIMEOUT_MS, AI_MAX_TOKENS } = process.env;
 if (!AI_API_KEY || !AI_MODEL) throw new Error("AI_NOT_CONFIGURED");
 const base = (AI_BASE_URL || "https://api.mwapi.dev").replace(/\\/+$/, "");
 const path = AI_CHAT_COMPLETIONS_PATH || "/v1/chat/completions";
 const endpoint = path.startsWith("http") ? path : base + (path.startsWith("/") ? path : "/" + path);
 const controller = new AbortController(); const timeout = Math.min(Math.max(Number(AI_TIMEOUT_MS) || 20000, 3000), 60000);
 const timer = setTimeout(() => controller.abort(), timeout);
 try {
  const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${AI_API_KEY}` }, cache: "no-store", signal: controller.signal, body: JSON.stringify({ model: AI_MODEL, temperature: 0.2, max_tokens: Number(AI_MAX_TOKENS) || 350, response_format: { type: "json_object" }, messages: [{ role: "system", content: "Return only valid JSON with exactly two keys: category and response. category must be exactly Sales, Support, General, or Complaint. response must be concise, polite and helpful. Do not invent prices, policies or guarantees. Ask one follow-up question if needed." }, { role: "user", content: message }] }) });
  if (!response.ok) { if (response.status === 429) throw new Error("AI_RATE_LIMIT"); throw new Error("AI_PROVIDER_ERROR"); }
  const payload: unknown = await response.json(); const content = (payload as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content;
  if (!content) throw new Error("AI_INVALID_RESPONSE"); let parsed: unknown; try { parsed = JSON.parse(content); } catch { throw new Error("AI_INVALID_RESPONSE"); }
  const valid = resultSchema.safeParse(parsed); if (!valid.success) throw new Error("AI_INVALID_RESPONSE"); return valid.data;
 } catch (error) { if (error instanceof Error && error.name === "AbortError") throw new Error("AI_TIMEOUT"); throw error; } finally { clearTimeout(timer); }
}
