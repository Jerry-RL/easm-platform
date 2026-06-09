import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/app.js";
import prisma from "../src/lib/prisma.js";
import { closeRedis } from "../src/lib/redis.js";

describe("Health API", () => {
  after(async () => {
    await closeRedis();
    await prisma.$disconnect();
  });

  it("GET /api/v1/health should return status", async () => {
    const res = await request(app).get("/api/v1/health");

    assert.ok([200, 503].includes(res.status));
    assert.ok(res.body.data);
    assert.ok(res.body.data.checks);
  });

  it("GET / should return API info", async () => {
    const res = await request(app).get("/");

    assert.equal(res.status, 200);
    assert.equal(res.body.name, "EASM Platform API");
  });
});

describe("Auth API", () => {
  it("POST /api/v1/auth/login should reject invalid body", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "invalid" });

    assert.equal(res.status, 400);
    assert.equal(res.body.code, 40001);
  });

  it("GET /api/v1/auth/me should require auth", async () => {
    const res = await request(app).get("/api/v1/auth/me");

    assert.equal(res.status, 401);
    assert.equal(res.body.code, 40101);
  });
});

describe("404 handler", () => {
  it("should return 404 for unknown routes", async () => {
    const res = await request(app).get("/api/v1/unknown");

    assert.equal(res.status, 404);
    assert.equal(res.body.code, 40401);
  });
});
