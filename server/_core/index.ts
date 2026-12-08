/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import "dotenv/config";
import { createServer } from "http";
import { config, logger } from "../src/config";
import { createApp } from "../src/app";
import { closeDb } from "../src/db";
import { runFullSeed } from "../src/db/seed";
import { startReminderScheduler, stopReminderScheduler } from "../src/jobs/reminders";
import { serveStatic, setupVite } from "./vite";

async function startServer() {
  const app = createApp();
  const server = createServer(app);

  // Auto-seed demo data if empty (idempotent)
  try {
    const seedRes = await runFullSeed();
    if (!seedRes.alreadySeeded) {
      logger.info("Auto-seeded Swagata Desk demo workspaces on startup");
    }
  } catch (err) {
    logger.warn({ err }, "Startup auto-seed skipped or failed");
  }

  // Start in-process 1-minute reminder scheduler
  startReminderScheduler();

  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || config.PORT || 3000);
  server.on("error", (error) => {
    logger.error({ error }, "Server failed");
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () => {
    logger.info({ port, env: config.NODE_ENV }, `Swagata Desk listening on http://0.0.0.0:${port}`);
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "Shutting down gracefully");
    stopReminderScheduler();
    server.close(async () => {
      await closeDb();
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

startServer().catch((err) => {
  logger.error({ err }, "Failed to start Swagata Desk server");
  process.exit(1);
});
