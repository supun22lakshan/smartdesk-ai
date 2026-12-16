import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/mongodb";
import Inquiry from "@/models/Inquiry";
import { generateInquiryReply } from "@/lib/ai-client";
import { isAdmin } from "@/lib/auth";
import { checkInquiryRateLimit } from "@/lib/rate-limit";
import { MAX_MESSAGE_LENGTH, INQUIRY_CATEGORIES, INQUIRY_STATUSES } from "@/lib/constants";
const createSchema = z.object({ message: z.string().trim().min(5).max(MAX_MESSAGE_LENGTH) });

export async function POST(request: Request) {
  try {
    const parsed = createSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Please enter an inquiry between 5 and 3000 characters." }, { status: 400 });
    const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const clientKey = forwarded || request.headers.get("x-real-ip") || "unknown";
    const limit = checkInquiryRateLimit(clientKey);
    if (!limit.allowed) return NextResponse.json({ error: "Too many inquiries. Please wait a few minutes and try again." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
    const ai = await generateInquiryReply(parsed.data.message);
    await connectDB();
    const inquiry = await Inquiry.create({ customerMessage: parsed.data.message, aiResponse: ai.response, category: ai.category, status: "Pending", isSampleData: false });
    return NextResponse.json({ inquiry: { id: inquiry.id, response: inquiry.aiResponse, category: inquiry.category, status: inquiry.status, createdAt: inquiry.createdAt } }, { status: 201 });
  } catch (error) {
    const code = error instanceof Error ? error.message : "UNKNOWN";
    const messages: Record<string,string> = { AI_NOT_CONFIGURED: "AI service is not configured yet. Please contact the administrator.", AI_RATE_LIMIT: "The AI service is busy or its quota has been reached. Please try again later.", AI_TIMEOUT: "The AI service took too long to respond. Please try again.", AI_INVALID_RESPONSE: "The AI service returned an unreadable response. Please try again." };
    if (code === "AI_PROVIDER_ERROR") return NextResponse.json({ error: "The AI provider could not process this inquiry right now." }, { status: 502 });
    if (messages[code]) return NextResponse.json({ error: messages[code] }, { status: code === "AI_NOT_CONFIGURED" ? 503 : 502 });
    return NextResponse.json({ error: "Unable to process your inquiry. Please try again." }, { status: 500 });
  }
}

export async function GET(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    await connectDB();
    const params = new URL(request.url).searchParams;
    const category = params.get("category"); const status = params.get("status"); const source = params.get("source");
    const filter: Record<string, unknown> = {};
    if (category && INQUIRY_CATEGORIES.includes(category as typeof INQUIRY_CATEGORIES[number])) filter.category = category;
    if (status && INQUIRY_STATUSES.includes(status as typeof INQUIRY_STATUSES[number])) filter.status = status;
    if (source === "sample") filter.isSampleData = true;
    if (source === "real") filter.isSampleData = false;
    const inquiries = await Inquiry.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    return NextResponse.json({ inquiries });
  } catch { return NextResponse.json({ error: "Unable to load inquiries." }, { status: 500 }); }
}
