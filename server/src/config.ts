import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

// Load the project-root .env in local development. Render-provided environment
// variables take precedence because dotenv does not overwrite existing values.
dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const configSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1),
  CLIENT_ORIGIN: z.string().url().default("http://localhost:5173"),
  JWT_SECRET: z.string().min(32),
  ADMIN_EMAIL: z.string().email(),
  ADMIN_PASSWORD: z.string().min(12),
  SUB2API_BASE_URL: z.string().url().default("https://api.mwapi.dev/v1"),
  SUB2API_API_KEY: z.string().default(""),
  SUB2API_MODEL: z.string().default("claude-sonnet-4-6"),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().max(120000).default(20000),
});

export const env = configSchema.parse(process.env);
