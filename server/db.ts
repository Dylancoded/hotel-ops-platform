import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { users } from "../drizzle/schema";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    _db = drizzle(process.env.DATABASE_URL);
  }
  return _db;
}

export async function verifyDatabaseConnection() {
  const db = await getDb();
  if (!db) {
    throw new Error("DATABASE_URL is not configured; hotel data cannot be loaded.");
  }

  await db.execute(sql`SELECT 1`);
}

export async function getUserById(userId: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return result[0];
}

// TODO: add feature queries here as your schema grows.
