import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { userSecurity, users } from "../drizzle/schema";
import { getDb } from "./db";

const KEY_LENGTH = 64;

export function validatePasswordPolicy(password: string) {
  return password.length >= 12 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /\d/.test(password);
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, KEY_LENGTH).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, encoded: string | null | undefined) {
  if (!encoded) return false;
  const [, salt, expected] = encoded.split("$");
  if (!salt || !expected) return false;
  const actual = scryptSync(password, salt, KEY_LENGTH);
  const expectedBuffer = Buffer.from(expected, "hex");
  return expectedBuffer.length === actual.length && timingSafeEqual(actual, expectedBuffer);
}

export function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getUserSecurity(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(userSecurity).where(eq(userSecurity.userId, userId)).limit(1);
  return rows[0];
}

export async function setUserPassword(userId: number, password: string) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const passwordHash = hashPassword(password);
  await db.insert(userSecurity).values({ userId, passwordHash, passwordChangedAt: new Date(), failedAttempts: 0, lockedUntil: null }).onDuplicateKeyUpdate({ set: { passwordHash, passwordChangedAt: new Date(), failedAttempts: 0, lockedUntil: null } });
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return rows[0];
}

export async function getUserByUsername(username: string) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(users).where(eq(users.username, username)).limit(1);
  return rows[0];
}

export async function createPasswordReset(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const token = randomBytes(32).toString("base64url");
  await db.insert(userSecurity).values({ userId, resetTokenHash: hashResetToken(token), resetTokenExpiresAt: new Date(Date.now() + 30 * 60 * 1000) }).onDuplicateKeyUpdate({ set: { resetTokenHash: hashResetToken(token), resetTokenExpiresAt: new Date(Date.now() + 30 * 60 * 1000) } });
  return token;
}

export async function resetPasswordWithToken(token: string, password: string) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const tokenHash = hashResetToken(token);
  const rows = await db.select().from(userSecurity).where(eq(userSecurity.resetTokenHash, tokenHash)).limit(1);
  const record = rows[0];
  if (!record?.resetTokenExpiresAt || record.resetTokenExpiresAt.getTime() < Date.now()) return false;
  await db.update(userSecurity).set({ passwordHash: hashPassword(password), passwordChangedAt: new Date(), resetTokenHash: null, resetTokenExpiresAt: null, failedAttempts: 0, lockedUntil: null }).where(eq(userSecurity.id, record.id));
  return true;
}
