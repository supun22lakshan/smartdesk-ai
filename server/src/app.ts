import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt, { type JwtPayload } from "jsonwebtoken";
import mongoose from "mongoose";
import { env } from "./config.js";
import { Inquiry, statuses } from "./models.js";
import { askAi } from "./ai.js";
import { adminLoginSchema, inquiryInputSchema, statusInputSchema } from "./validation.js";
import { getApiErrorResponse } from "./error-response.js";

export const app = express();
// Render terminates TLS and forwards one trusted proxy hop in front of the service.
if (env.NODE_ENV === "production") app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet());
// Inquiry records contain personal information; prevent browser and intermediary caching.
app.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser/server-to-server requests, but only grant browser CORS
    // access to the exact configured frontend origin.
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

  // Avoid spending AI quota when MongoDB is already unavailable.
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ message: "The inquiry service is temporarily unavailable. Please try again shortly." });
  }

  // One provider request per valid inquiry. Never fabricate an AI response on failure.
  const ai = await askAi(input.message);
  const inquiry = await Inquiry.create({
    ...input,
    email: input.email.toLowerCase(),
    category: ai.category,
    aiResponse: ai.response,
    status: "Pending",
    source: "ai",
  });
  return res.status(201).json({ inquiry });
}));

app.get("/api/inquiries", protect, asyncRoute(async (_req, res) => {
  const inquiries = await Inquiry.find().sort({ createdAt: -1 }).limit(200).lean();
  return res.json({ inquiries });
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
