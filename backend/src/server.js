import app from "./app.js";
import config from "./config/index.js";
import prisma from "./lib/prisma.js";
import { connectMongo, disconnectMongo } from "./lib/mongo.js";
import { closeRedis } from "./lib/redis.js";
import { closeScanQueue } from "./queues/scan.queue.js";
import { closeMonitorQueue } from "./queues/monitor.queue.js";
import { startMonitorScheduler, stopMonitorScheduler } from "./schedulers/monitor.scheduler.js";
import { startCveScheduler, stopCveScheduler } from "./schedulers/cve.scheduler.js";

const startServer = async () => {
  try {
    await prisma.$connect();
    console.log("PostgreSQL connected");

    await connectMongo();

    startMonitorScheduler();
    startCveScheduler();

    app.listen(config.port, () => {
      console.log(`EASM API running on http://localhost:${config.port}`);
      console.log(`Health check: http://localhost:${config.port}/api/v1/health`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

const shutdown = async () => {
  console.log("Shutting down...");
  stopMonitorScheduler();
  stopCveScheduler();
  await closeScanQueue();
  await closeMonitorQueue();
  await closeRedis();
  await disconnectMongo();
  await prisma.$disconnect();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

startServer();
