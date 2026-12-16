import mongoose from "mongoose";
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) throw new Error("Missing MONGODB_URI environment variable.");
type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
declare global { var mongooseCache: Cache | undefined; }
const cached = global.mongooseCache ?? (global.mongooseCache = { conn: null, promise: null });
export async function connectDB() { if (cached.conn) return cached.conn; if (!cached.promise) cached.promise = mongoose.connect(MONGODB_URI, { bufferCommands: false }); try { cached.conn = await cached.promise; } catch (error) { cached.promise = null; throw error; } return cached.conn; }
