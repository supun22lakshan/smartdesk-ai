import { z } from "zod";
import { statuses } from "./models.js";

export const inquiryInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(10).max(3000),
});

export const adminLoginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(200),
});

export const statusInputSchema = z.object({
  status: z.enum(statuses),
});
