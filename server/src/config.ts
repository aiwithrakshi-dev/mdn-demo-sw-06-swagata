/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import pino from "pino";
import { z } from "zod";
import { DEFAULT_TIMEZONE } from "../../shared/constants";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().default(3000),
  SESSION_SECRET: z.string().default("swagata-desk-dev-session-secret-change-in-prod"),
  APP_URL: z.string().default("http://localhost:3000"),
  DEMO_MODE: z
    .string()
    .optional()
    .transform((v) => v !== "false"),
  AI_PROVIDER: z.enum(["rules", "llm"]).default("rules"),
  DEFAULT_TIMEZONE: z.string().default(DEFAULT_TIMEZONE),
  DATABASE_URL: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);
export const config = parsed.success
  ? parsed.data
  : {
      NODE_ENV: "development" as const,
      PORT: 3000,
      SESSION_SECRET: "swagata-desk-dev-session-secret",
      APP_URL: "http://localhost:3000",
      DEMO_MODE: true,
      AI_PROVIDER: "rules" as const,
      DEFAULT_TIMEZONE,
      DATABASE_URL: process.env.DATABASE_URL,
    };

export const logger = pino({
  level: config.NODE_ENV === "test" ? "silent" : "info",
});
