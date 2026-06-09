import Bull from "bull";
import config from "./config.js";
import { connectMongo, disconnectMongo } from "./lib/mongo.js";
import prisma from "./lib/prisma.js";
import { runScanPipeline } from "./pipeline/scan.pipeline.js";
import { runMonitorPipeline } from "./pipeline/monitor.pipeline.js";
import {
  markTaskRunning,
  markTaskCompleted,
  markTaskFailed,
  upsertDiscoveredAssets,
  updateTaskProgress,
} from "./lib/taskStore.js";
import { getRuleCount } from "./fingerprints/engine.js";

const SCAN_STEPS = ["subdomain", "portscan", "fingerprint", "complete"];

const processScanJob = async (job) => {
  const { taskId, orgId, clues = [] } = job.data;

  console.log(`[worker] Scan task: ${taskId}`);
  await markTaskRunning(taskId);
  await job.progress(10);

  try {
    for (let i = 0; i < SCAN_STEPS.length - 1; i++) {
      await updateTaskProgress(taskId, SCAN_STEPS[i], Math.round(((i + 1) / SCAN_STEPS.length) * 80));
    }

    const result = await runScanPipeline({ taskId, orgId, clues });
    const upsertStats = await upsertDiscoveredAssets(orgId, taskId, result.assets);

    const finalStats = { ...result.stats, ...upsertStats };
    await markTaskCompleted(taskId, finalStats);
    await job.progress(100);

    return { taskId, status: "completed", stats: finalStats };
  } catch (error) {
    await markTaskFailed(taskId, error.message);
    throw error;
  }
};

const processMonitorJob = async (job) => {
  const { policyId, orgId, assets = [] } = job.data;

  console.log(`[worker] Monitor job: policy ${policyId}, ${assets.length} assets`);

  try {
    const result = await runMonitorPipeline({ orgId, policyId, assets });
    console.log(`[worker] Monitor done:`, result.stats);
    return { policyId, status: "completed", stats: result.stats };
  } catch (error) {
    console.error(`[worker] Monitor failed:`, error.message);
    throw error;
  }
};

const startWorker = async () => {
  await connectMongo();
  await prisma.$connect();
  console.log("[scanner] PostgreSQL connected");
  console.log(`[scanner] Fingerprint rules loaded: ${getRuleCount()}`);

  const scanQueue = new Bull(config.scanQueueName, config.redisUrl);
  const monitorQueue = new Bull(config.monitorQueueName, config.redisUrl);

  scanQueue.process(config.concurrency, processScanJob);
  monitorQueue.process(config.concurrency, processMonitorJob);

  scanQueue.on("failed", (job, err) => {
    console.error(`[scan] Job ${job?.id} failed:`, err.message);
  });

  monitorQueue.on("failed", (job, err) => {
    console.error(`[monitor] Job ${job?.id} failed:`, err.message);
  });

  console.log("=================================");
  console.log("  EASM Scanner Worker Started");
  console.log(`  Scan queue:    ${config.scanQueueName}`);
  console.log(`  Monitor queue: ${config.monitorQueueName}`);
  console.log(`  Concurrency:   ${config.concurrency}`);
  console.log("=================================");

  const shutdown = async () => {
    console.log("[worker] Shutting down...");
    await scanQueue.close();
    await monitorQueue.close();
    await disconnectMongo();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
};

startWorker().catch((err) => {
  console.error("[worker] Failed to start:", err);
  process.exit(1);
});
