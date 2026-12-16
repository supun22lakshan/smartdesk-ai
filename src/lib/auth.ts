import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
const COOKIE = "smartdesk_admin_session";
function getSecret() { const value = process.env.SESSION_SECRET; if (!value || value.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters."); return new TextEncoder().encode(value); }
export async function createAdminSession(email: string) { const token = await new SignJWT({ role: "admin", email }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("8h").sign(getSecret()); const store = await cookies(); store.set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 28800 }); }
export async function isAdmin() { const store = await cookies(); const token = store.get(COOKIE)?.value; if (!token) return false; try { const { payload } = await jwtVerify(token, getSecret()); return payload.role === "admin" && typeof payload.email === "string"; } catch { return false; } }
export async function clearAdminSession() { const store = await cookies(); store.delete(COOKIE); }
