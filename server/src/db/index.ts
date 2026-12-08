/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "../../../drizzle/schema";

const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sql = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql;
  return typeof sql === "string" && /^\s*(select|show)\b/i.test(sql);
}

let _pool: mysql.Pool | null = null;
type AppDb = ReturnType<typeof drizzle<typeof schema>>;
let _db: AppDb | null = null;

export function getPool() {
  if (!_pool) {
    const uri = process.env.DATABASE_URL;
    if (!uri) {
      throw new Error("DATABASE_URL is not configured");
    }
    const pool = mysql.createPool({
      uri,
      connectionLimit: 10,
      maxIdle: 5,
      idleTimeout: IDLE_TIMEOUT_MS,
      timezone: "Z",
    });

    for (const method of ["query", "execute"] as const) {
      const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
      const runWithRetry = async (...args: unknown[]) => {
        try {
          return await run(...args);
        } catch (error) {
          if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
          return run(...args);
        }
      };
      Object.assign(pool, { [method]: runWithRetry });
    }
    _pool = pool;
  }
  return _pool;
}

export function getDb(): AppDb {
  if (!_db) {
    _db = drizzle(getPool(), { schema, mode: "default" }) as unknown as AppDb;
  }
  return _db;
}

export async function closeDb() {
  if (_pool) {
    await _pool.end();
    _pool = null;
    _db = null;
  }
}

export { schema };
