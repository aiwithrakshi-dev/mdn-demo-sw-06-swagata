/*
 * Design and developed by https://www.mydesignnexus.in/
 * Watermark: mydesignnexus
 */
import { describe, expect, it } from "vitest";
import request from "supertest";

const BASE = process.env.TEST_API_URL || "http://127.0.0.1:3000";
const CSRF = { "X-Requested-With": "SwagataDesk" };

describe("Swagata Desk API integration tests", () => {
  it("responds 200 on /health and /health/ready", async () => {
    const h = await request(BASE).get("/health");
    expect(h.status).toBe(200);
    expect(h.body.status).toBe("ok");

    const r = await request(BASE).get("/health/ready");
    expect(r.status).toBe(200);
    expect(r.body.database).toBe("ok");
  }, 15_000);

  it("authenticates clinic owner, returns /me, and enforces tenant isolation", async () => {
    const ownerAgent = request.agent(BASE);
    const login = await ownerAgent
      .post("/api/v1/auth/login")
      .set(CSRF)
      .send({ email: "owner@kaveri.demo", password: "Demo@12345" });
    expect(login.status).toBe(200);
    expect(login.body.user.email).toBe("owner@kaveri.demo");

    const me = await ownerAgent.get("/api/v1/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.authenticated).toBe(true);
    expect(me.body.activeOrg.slug).toBe("kaveri-dental");

    // Fetch a Salon customer ID using Salon owner
    const salonAgent = request.agent(BASE);
    await salonAgent
      .post("/api/v1/auth/login")
      .set(CSRF)
      .send({ email: "owner@mallige.demo", password: "Demo@12345" });
    const salonCusts = await salonAgent.get("/api/v1/customers?pageSize=5");
    expect(salonCusts.status).toBe(200);
    const salonCustomerId = salonCusts.body.data[0].id;

    // Clinic owner attempting to access Salon customer must receive 404
    const crossTenant = await ownerAgent.get(`/api/v1/customers/${salonCustomerId}`);
    expect(crossTenant.status).toBe(404);
  }, 20_000);

  it("enforces front desk RBAC (masked phones, no revenue, 403 on service creation)", async () => {
    const deskAgent = request.agent(BASE);
    const login = await deskAgent
      .post("/api/v1/auth/login")
      .set(CSRF)
      .send({ email: "desk@kaveri.demo", password: "Demo@12345" });
    expect(login.status).toBe(200);

    const analytics = await deskAgent.get("/api/v1/analytics?days=30");
    expect(analytics.status).toBe(200);
    expect(analytics.body.kpis.current.estimatedRevenueByAi).toBeNull();

    const custs = await deskAgent.get("/api/v1/customers?pageSize=3");
    expect(custs.status).toBe(200);
    expect(custs.body.data[0].phone).toContain("••••••");

    const forbidden = await deskAgent
      .post("/api/v1/services")
      .set(CSRF)
      .send({ name: "Unauthorized", category: "Test", durationMinutes: 30, priceInr: 100 });
    expect(forbidden.status).toBe(403);
  }, 20_000);

  it("prevents double booking on identical staff/time slot with 409 Conflict", async () => {
    const ownerAgent = request.agent(BASE);
    await ownerAgent
      .post("/api/v1/auth/login")
      .set(CSRF)
      .send({ email: "owner@kaveri.demo", password: "Demo@12345" });

    const [custs, svcs, staff] = await Promise.all([
      ownerAgent.get("/api/v1/customers?pageSize=2"),
      ownerAgent.get("/api/v1/services"),
      ownerAgent.get("/api/v1/team/staff"),
    ]);

    const customerId = custs.body.data[0].id;
    const serviceId = svcs.body.data[0].id;
    const staffId = staff.body.data[0].id;
    const startsAt = new Date(Date.now() + (65 + Math.floor(Math.random() * 25)) * 86_400_000);
    startsAt.setUTCHours(5, 0, 0, 0);

    const first = await ownerAgent.post("/api/v1/appointments").set(CSRF).send({
      customerId,
      serviceId,
      staffId,
      startsAt: startsAt.toISOString(),
      source: "staff",
    });
    expect(first.status).toBe(201);

    const second = await ownerAgent.post("/api/v1/appointments").set(CSRF).send({
      customerId,
      serviceId,
      staffId,
      startsAt: startsAt.toISOString(),
      source: "staff",
    });
    expect(second.status).toBe(409);

    // Clean up test booking by cancelling
    const createdId = first.body?.data?.id || first.body?.id;
    if (createdId) {
      await ownerAgent
        .patch(`/api/v1/appointments/${createdId}`)
        .set(CSRF)
        .send({ status: "cancelled", cancelReason: "Test cleanup" });
    }
  }, 20_000);

  it("handles public multilingual chat and reminder run-now endpoint", async () => {
    const orgInfo = await request(BASE).get("/api/v1/public/orgs/kaveri-dental");
    expect(orgInfo.status).toBe(200);
    expect(orgInfo.body.org.slug).toBe("kaveri-dental");

    const conv = await request(BASE)
      .post("/api/v1/public/orgs/kaveri-dental/conversations")
      .set(CSRF)
      .send({ channel: "web_chat", language: "kn" });
    expect(conv.status).toBe(201);

    const knReply = await request(BASE)
      .post(`/api/v1/public/conversations/${conv.body.conversationId}/messages`)
      .set(CSRF)
      .set("X-Visitor-Token", conv.body.visitorToken)
      .send({ body: "ನಿಮ್ಮ opening hours ಏನು?", language: "kn" });
    expect([200, 201]).toContain(knReply.status);
    expect(typeof (knReply.body.aiMessage?.body || knReply.body.reply)).toBe("string");

    const ownerAgent = request.agent(BASE);
    await ownerAgent
      .post("/api/v1/auth/login")
      .set(CSRF)
      .send({ email: "owner@kaveri.demo", password: "Demo@12345" });
    const runNow = await ownerAgent.post("/api/v1/reminders/run-now").set(CSRF);
    expect(runNow.status).toBe(200);
    expect(typeof runNow.body.processed).toBe("number");
  }, 20_000);
});
