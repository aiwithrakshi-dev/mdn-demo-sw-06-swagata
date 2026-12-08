/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import crypto from "crypto";
import compression from "compression";
import cookieParser from "cookie-parser";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import { sql } from "drizzle-orm";
import { config, logger } from "./config";
import { getDb } from "./db";
import { attachSession, csrfGuard } from "./middleware/auth";
import { authRouter } from "./routes/auth";
import { appointmentsRouter, customersRouter } from "./routes/customersAndAppointments";
import {
  adminRouter,
  analyticsRouter,
  dashboardRouter,
  miscOrgRouter,
} from "./routes/dashboardAnalyticsAdmin";
import { callsRouter, inboxRouter, publicChatRouter } from "./routes/inboxCallsPublic";
import { orgRouter } from "./routes/org";
import { receptionistRouter, remindersRouter } from "./routes/receptionistAndReminders";
import { servicesRouter, teamRouter } from "./routes/teamAndServices";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // Security headers — intentionally omit X-Frame-Options and frame-ancestors so Manus Cloud Preview iframe works cleanly
  app.use(
    helmet({
      frameguard: false,
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          "frame-ancestors": null,
          "script-src": ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
          "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
          "img-src": ["'self'", "data:", "blob:", "https:"],
          "connect-src": ["'self'", "https:", "ws:", "wss:"],
        },
      },
    })
  );

  app.use(compression());
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: false }));
  app.use(cookieParser());

  // Request ID
  app.use((req, res, next) => {
    req.requestId = crypto.randomUUID();
    res.setHeader("X-Request-Id", req.requestId);
    res.setHeader("X-Design-Developed-By", "https://www.mydesignnexus.in/");
    res.setHeader("X-Watermark", "mydesignnexus");
    next();
  });

  // Health & readiness endpoints
  const healthHandler = (_req: Request, res: Response) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  };
  app.get("/health", healthHandler);
  app.get("/api/health", healthHandler);

  app.get("/health/ready", async (_req, res) => {
    try {
      const db = getDb();
      await db.execute(sql`SELECT 1`);
      return res.json({ status: "ready", database: "ok" });
    } catch {
      return res.status(503).json({ status: "unavailable", database: "error" });
    }
  });

  // SEO routes
  app.get("/robots.txt", (_req, res) => {
    res.type("text/plain").send(
      `User-agent: *\nAllow: /\nDisallow: /app/\nDisallow: /admin/\nSitemap: ${config.APP_URL}/sitemap.xml\n`
    );
  });

  app.get("/sitemap.xml", (_req, res) => {
    const base = config.APP_URL.replace(/\/$/, "");
    const urls = ["/", "/login", "/signup", "/privacy", "/terms", "/chat/kaveri-dental"];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${base}${u}</loc></url>`)
      .join("\n")}\n</urlset>`;
    res.type("application/xml").send(xml);
  });

  // Platform config stub for browser
  app.get("/api/platform/config.js", (_req, res) => {
    res.type("application/javascript").send(`window.__SWAGATA_CONFIG__ = { demoMode: ${config.DEMO_MODE} };`);
  });

  // Attach session & CSRF guard on /api/v1
  app.use("/api/v1", attachSession, csrfGuard);

  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/org", orgRouter);
  app.use("/api/v1/team", teamRouter);
  app.use("/api/v1/services", servicesRouter);
  app.use("/api/v1/customers", customersRouter);
  app.use("/api/v1/appointments", appointmentsRouter);
  app.use("/api/v1/inbox", inboxRouter);
  app.use("/api/v1/calls", callsRouter);
  app.use("/api/v1/public", publicChatRouter);
  app.use("/api/v1/receptionist", receptionistRouter);
  app.use("/api/v1/reminders", remindersRouter);
  app.use("/api/v1/dashboard", dashboardRouter);
  app.use("/api/v1/analytics", analyticsRouter);
  app.use("/api/v1/admin", adminRouter);
  app.use("/api/v1", miscOrgRouter);

  // 404 for unknown API routes
  app.use("/api", (_req, res) => {
    res.status(404).json({
      error: { code: "NOT_FOUND", message: "API endpoint not found." },
    });
  });

  // Global error handler (never leaks stack traces)
  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    logger.error({ err, requestId: req.requestId, path: req.path }, "Unhandled API error");
    const status = typeof err?.status === "number" ? err.status : 500;
    res.status(status).json({
      error: {
        code: err?.code || "INTERNAL_ERROR",
        message: status < 500 ? err.message : "Something went wrong on our side. Please try again.",
        requestId: req.requestId,
      },
    });
  });

  return app;
}
