import { eq, sql } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import { parse as parseCookieHeader } from "cookie";
import type { Request } from "express";
import { systemSettings, userSecurity, users, type User } from "../drizzle/schema";
import { COOKIE_NAME } from "../shared/const";
import { getDb } from "./db";
import { getUserById } from "./db";
import {
  hashPassword,
  getUserByUsername,
  verifyPassword,
  validatePasswordPolicy,
} from "./security";

export const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;

const DUMMY_PASSWORD_HASH = hashPassword("LocalAuthenticationDummyPassword42");

function getSessionSecret() {
  const secret = new TextEncoder().encode(process.env.JWT_SECRET ?? "");
  if (secret.byteLength < 32) {
    throw new Error("JWT_SECRET must contain at least 32 bytes.");
  }
  return secret;
}

export async function createSessionToken(userId: number) {
  return new SignJWT({ userId })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime(Math.floor((Date.now() + SESSION_DURATION_MS) / 1000))
    .sign(getSessionSecret());
}

export async function authenticateRequest(req: Request): Promise<User | null> {
  const token = parseCookieHeader(req.headers.cookie ?? "")[COOKIE_NAME];
  if (!token) return null;

  const secret = getSessionSecret();
  let userId: number;
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
    });
    userId = Number(payload.userId);
  } catch {
    return null;
  }

  if (!Number.isSafeInteger(userId) || userId < 1) return null;
  return (await getUserById(userId)) ?? null;
}

export async function getLocalSetupStatus() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const rows = await db
    .select({ setupComplete: systemSettings.setupComplete })
    .from(systemSettings)
    .where(eq(systemSettings.id, 1))
    .limit(1);
  if (!rows[0]) throw new Error("System setup state is missing; apply database migrations.");
  return { needsSetup: rows[0].setupComplete === 0 };
}

export async function createInitialAdmin(input: {
  username: string;
  name: string;
  email?: string;
  password: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  if (!validatePasswordPolicy(input.password)) {
    throw new Error("Password must be at least 12 characters and include uppercase, lowercase, and a number.");
  }

  const username = input.username.trim().toLowerCase();
  return db.transaction(async (tx) => {
    const settings = await tx
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.id, 1))
      .limit(1)
      .for("update");
    if (!settings[0]) throw new Error("System setup state is missing; apply database migrations.");
    if (settings[0].setupComplete !== 0) throw new Error("Initial administrator setup is already complete.");

    const [user] = await tx
      .insert(users)
      .values({
        username,
        name: input.name.trim(),
        email: input.email?.trim().toLowerCase() || null,
        loginMethod: "local",
        role: "admin",
      })
      .$returningId();
    const userId = user?.id;
    if (!userId) throw new Error("Could not create the initial administrator.");

    await tx.insert(userSecurity).values({
      userId,
      passwordHash: hashPassword(input.password),
      passwordChangedAt: new Date(),
    });
    await tx
      .update(systemSettings)
      .set({ setupComplete: 1 })
      .where(eq(systemSettings.id, 1));

    return userId;
  });
}

export async function authenticateLocalUser(username: string, password: string) {
  const normalizedUsername = username.trim().toLowerCase();
  const user = await getUserByUsername(normalizedUsername);
  const security = user
    ? await getSecurityRecord(user.id)
    : undefined;

  if (!user || !security?.passwordHash) {
    verifyPassword(password, DUMMY_PASSWORD_HASH);
    return null;
  }
  if (security.lockedUntil && security.lockedUntil.getTime() > Date.now()) {
    return null;
  }

  if (!verifyPassword(password, security.passwordHash)) {
    const db = await getDb();
    if (!db) throw new Error("Database unavailable");
    const lockThreshold = 5;
    const lockDurationMs = 15 * 60 * 1000;
    const newFailedAttempts = security.failedAttempts + 1;
    await db
      .update(userSecurity)
      .set({
        failedAttempts: sql`${userSecurity.failedAttempts} + 1`,
        lockedUntil:
          newFailedAttempts >= lockThreshold
            ? new Date(Date.now() + lockDurationMs)
            : null,
      })
      .where(eq(userSecurity.userId, user.id));
    return null;
  }

  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await Promise.all([
    db
      .update(userSecurity)
      .set({ failedAttempts: 0, lockedUntil: null })
      .where(eq(userSecurity.userId, user.id)),
    db.update(users).set({ lastSignedIn: new Date() }).where(eq(users.id, user.id)),
  ]);
  return user;
}

async function getSecurityRecord(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const rows = await db
    .select()
    .from(userSecurity)
    .where(eq(userSecurity.userId, userId))
    .limit(1);
  return rows[0];
}
