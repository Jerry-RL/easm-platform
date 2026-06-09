import prisma from "../lib/prisma.js";
import { pingRedis } from "../lib/redis.js";
import mongoose from "../lib/mongo.js";
import { asyncHandler, success } from "../utils/response.js";

export const healthCheck = asyncHandler(async (_req, res) => {
  const checks = {
    api: "ok",
    postgres: "unknown",
    mongodb: "unknown",
    redis: "unknown",
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.postgres = "ok";
  } catch {
    checks.postgres = "error";
  }

  if (mongoose.connection.readyState === 1) {
    checks.mongodb = "ok";
  } else if (!process.env.MONGODB_URI) {
    checks.mongodb = "skipped";
  } else {
    checks.mongodb = "error";
  }

  checks.redis = (await pingRedis()) ? "ok" : "error";

  const isHealthy =
    checks.postgres === "ok" &&
    (checks.mongodb === "ok" || checks.mongodb === "skipped") &&
    checks.redis === "ok";

  return res.status(isHealthy ? 200 : 503).json({
    code: isHealthy ? 0 : 50001,
    message: isHealthy ? "healthy" : "unhealthy",
    data: {
      status: isHealthy ? "healthy" : "unhealthy",
      checks,
      timestamp: new Date().toISOString(),
    },
  });
});

export const readiness = asyncHandler(async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  return success(res, { ready: true });
});
