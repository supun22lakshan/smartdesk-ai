import { NextResponse } from "next/server";
import { z } from "zod";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import Inquiry from "@/models/Inquiry";
import { isAdmin } from "@/lib/auth";
import { INQUIRY_STATUSES } from "@/lib/constants";
const schema = z.object({ status: z.enum(INQUIRY_STATUSES) });
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) { if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); const { id } = await context.params; if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: "Invalid inquiry ID." }, { status: 400 }); const parsed = schema.safeParse(await request.json()); if (!parsed.success) return NextResponse.json({ error: "Invalid status." }, { status: 400 }); try { await connectDB(); const inquiry = await Inquiry.findByIdAndUpdate(id, { status: parsed.data.status }, { new: true, runValidators: true }); if (!inquiry) return NextResponse.json({ error: "Inquiry not found." }, { status: 404 }); return NextResponse.json({ inquiry }); } catch { return NextResponse.json({ error: "Unable to update inquiry." }, { status: 500 }); } }
