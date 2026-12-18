import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt, { type JwtPayload } from "jsonwebtoken";
import mongoose from "mongoose";
import { env } from "./config.js";
import { Inquiry, statuses, categories } from "./models.js";
import { askAi } from "./ai.js";
import { adminLoginSchema, inquiryInputSchema, statusInputSchema } from "./validation.js";
import { getApiErrorResponse } from "./error-response.js";

export const app = express();
if (env.NODE_ENV === "production") app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet());
app.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || origin === env.CLIENT_ORIGIN) return callback(null, true);
    return callback(null, false);
  },
  methods: ["GET", "POST", "PATCH"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use(express.json({ limit: "20kb" }));

const publicLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many inquiries from this network. Please try again later." },
});
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const adminPasswordHash = bcrypt.hashSync(env.ADMIN_PASSWORD, 12);

const asyncRoute = (
  fn: (req: express.Request, res: express.Response) => Promise<unknown>,
) => (req: express.Request, res: express.Response, next: express.NextFunction) => {
  Promise.resolve(fn(req, res)).catch(next);
};

function protect(req: express.Request, res: express.Response, next: express.NextFunction) {
  const header = req.headers.authorization;
  try {
    if (!header?.startsWith("Bearer ")) throw new Error("Missing bearer token");
    const payload = jwt.verify(header.slice(7), env.JWT_SECRET, {
      issuer: "smartdesk-ai",
    }) as JwtPayload;
    if (payload.email !== env.ADMIN_EMAIL || payload.sub !== "admin") throw new Error("Invalid admin token");
    next();
  } catch {
    return res.status(401).json({ message: "Authentication required or session expired." });
  }
}

app.get("/api/health", (_req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;
  return res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? "ok" : "not_ready",
    database: databaseConnected ? "connected" : "disconnected",
  });
});

app.post("/api/auth/login", authLimit, asyncRoute(async (req, res) => {
  const input = adminLoginSchema.parse(req.body);
  const validEmail = input.email.toLowerCase() === env.ADMIN_EMAIL.toLowerCase();
  const validPassword = await bcrypt.compare(input.password, adminPasswordHash);
  if (!validEmail || !validPassword) {
    return res.status(401).json({ message: "Invalid email or password." });
  }
  const token = jwt.sign(
    { email: env.ADMIN_EMAIL },
    env.JWT_SECRET,
    { expiresIn: "8h", issuer: "smartdesk-ai", subject: "admin" },
  );
  return res.json({ token });
}));

app.post("/api/inquiries", publicLimit, asyncRoute(async (req, res) => {
  const input = inquiryInputSchema.parse(req.body);
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ message: "The inquiry service is temporarily unavailable. Please try again shortly." });
  }

  // AI is optional for capture reliability. A provider failure must never discard a valid customer inquiry.
  let category: (typeof categories)[number] = "General";
  let aiResponse = "Thank you. Your inquiry has been received and saved for our team to review. An AI-generated response is currently unavailable.";
  let source: "ai" | "fallback" = "fallback";

  if (env.AI_API_KEY && env.AI_MODEL) {
    try {
      const ai = await askAi(input.message);
      category = ai.category;
      aiResponse = ai.response;
      source = "ai";
    } catch {
      // Do not expose provider errors or credentials to customers; retain the inquiry in fallback mode.
      console.warn("AI processing was unavailable; inquiry will be saved using fallback mode.");
    }
  }

  const inquiry = await Inquiry.create({
    ...input,
    email: input.email.toLowerCase(),
    category,
    aiResponse,
    status: "Pending",
    source,
  });
  return res.status(201).json({ inquiry });
}));

app.get("/api/inquiries", protect, asyncRoute(async (req, res) => {
  const query = inquiryListQuerySchema.parse(req.query);
  const filter: Record<string, unknown> = {};
  if (query.category) filter.category = query.category;
  if (query.status) filter.status = query.status;
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\app.get("/api/inquiries", protect, asyncRoute(async (_req, res) => {
  const inquiries = await Inquiry.find().sort({ createdAt: -1 }).limit(200).lean();
  return res.json({ inquiries });
}));");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { email: { $regex: escaped, $options: "i" } },
      { message: { $regex: escaped, $options: "i" } },
      { aiResponse: { $regex: escaped, $options: "i" } },
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [inquiries, total, grouped] = await Promise.all([
    Inquiry.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(query.limit).lean(),
    Inquiry.countDocuments(filter),
    Inquiry.aggregate([
      { $group: { _id: { status: "$status", source: "$source" }, count: { $sum: 1 } } },
    ]),
  ]);

  const byStatus = Object.fromEntries(statuses.map((status) => [status, 0])) as Record<(typeof statuses)[number], number>;
  let aiProcessed = 0;
  let fallbackSaved = 0;
  for (const row of grouped) {
    if (row._id.status in byStatus) byStatus[row._id.status as (typeof statuses)[number]] += row.count;
    if (row._id.source === "ai") aiProcessed += row.count;
    else fallbackSaved += row.count;
  }

  return res.json({
    inquiries,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
    summary: {
      total: Object.values(byStatus).reduce((sum, count) => sum + count, 0),
      byStatus,
      aiProcessed,
      fallbackSaved,
    },
  });
}));

app.patch("/api/inquiries/:id/status", protect, asyncRoute(async (req, res) => {
  const { status } = statusInputSchema.parse(req.body);
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid inquiry ID." });
  }
  const inquiry = await Inquiry.findByIdAndUpdate(
    req.params.id,
    { status },
    { returnDocument: "after", runValidators: true },
  );
  if (!inquiry) return res.status(404).json({ message: "Inquiry not found." });
  return res.json({ inquiry });
}));

app.use((_req, res) => res.status(404).json({ message: "Route not found." }));
app.use((
  error: unknown,
  _req: express.Request,
  res: express.Response,
  _next: express.NextFunction,
) => {
  const response = getApiErrorResponse(error);
  if (response.logMessage) console.error("Request failed:", response.logMessage);
  return res.status(response.status).json({ message: response.message });
});
