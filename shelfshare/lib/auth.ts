import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import {
  createLibrary,
  createSession,
  createUser,
  deleteSession,
  getSessionUser,
  getUserByEmail,
  type User,
} from "@/lib/db/queries";
import { getDb, withTransaction } from "@/lib/db";
import { grantSignupCredits } from "@/lib/credits";

const scryptAsync = promisify(scrypt);

export const SESSION_COOKIE = "shelfshare_session";
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const SCRYPT_KEYLEN = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, SCRYPT_KEYLEN)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hashHex] = stored.split(":");
  if (!salt || !hashHex) return false;
  const derived = (await scryptAsync(password, salt, SCRYPT_KEYLEN)) as Buffer;
  const expected = Buffer.from(hashHex, "hex");
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

export class AuthError extends Error {}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function deriveNameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "User";
  return local
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim() || "User";
}

/** Creates a user, their default library, and grants the signup credit bonus. */
export async function signUp(input: { email: string; name?: string; password: string }): Promise<User> {
  const email = input.email.trim().toLowerCase();
  const name = (input.name ?? "").trim() || deriveNameFromEmail(email);
  if (!EMAIL_RE.test(email)) throw new AuthError("Enter a valid email address.");
  if (input.password.length < 8) throw new AuthError("Password must be at least 8 characters.");
  if (getUserByEmail(email)) throw new AuthError("An account with that email already exists.");

  const passwordHash = await hashPassword(input.password);

  return withTransaction((db) => {
    const user = createUser(db, { email, name, passwordHash, credits: 0 });
    createLibrary(db, user.id, `${name}'s Library`);
    const credited = grantSignupCredits(db, user.id);
    return credited;
  });
}

export async function logIn(input: { email: string; password: string }): Promise<User> {
  const user = getUserByEmail(input.email);
  if (!user) throw new AuthError("Incorrect email or password.");
  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok) throw new AuthError("Incorrect email or password.");
  return user;
}

export async function setSessionCookie(userId: string) {
  const session = createSession(userId, SESSION_TTL_MS);
  const store = await cookies();
  store.set(SESSION_COOKIE, session.id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(session.expiresAt),
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  const sessionId = store.get(SESSION_COOKIE)?.value;
  if (sessionId) deleteSession(sessionId);
  store.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<User | null> {
  const store = await cookies();
  const sessionId = store.get(SESSION_COOKIE)?.value;
  if (!sessionId) return null;
  return getSessionUser(sessionId);
}

/** Touches the DB connection so route handlers can rely on module init order. */
export function ensureDb() {
  getDb();
}
