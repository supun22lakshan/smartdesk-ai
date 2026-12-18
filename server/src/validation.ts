import { z } from "zod";
import { categories, statuses } from "./models.js";

export const inquiryInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(10).max(3000),
}).strict();

export const adminLoginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
}).strict();

export const statusInputSchema = z.object({
  status: z.enum(statuses),
}).strict();


export const inquiryListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  category: z.enum(categories).optional(),
  status: z.enum(statuses).optional(),
  search: z.string().trim().max(120).optional(),
}).strict();
