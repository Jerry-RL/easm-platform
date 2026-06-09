import Bull from "bull";
import config from "../config/index.js";

export const SCAN_QUEUE_NAME = "easm:scan-tasks";

let scanQueue = null;

export const getScanQueue = () => {
  if (!scanQueue) {
    scanQueue = new Bull(SCAN_QUEUE_NAME, config.redisUrl, {
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 5000 },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    });
  }
  return scanQueue;
};

export const enqueueScanTask = async (taskId, payload = {}) => {
  const queue = getScanQueue();
  const job = await queue.add(
    { taskId, ...payload },
    { jobId: taskId },
  );
  return job;
};

export const closeScanQueue = async () => {
  if (scanQueue) {
    await scanQueue.close();
    scanQueue = null;
  }
};
