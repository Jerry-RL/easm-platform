import Bull from "bull";
import config from "../config/index.js";

export const MONITOR_QUEUE_NAME = "easm:monitor-tasks";

let monitorQueue = null;

export const getMonitorQueue = () => {
  if (!monitorQueue) {
    monitorQueue = new Bull(MONITOR_QUEUE_NAME, config.redisUrl, {
      defaultJobOptions: {
        attempts: 2,
        backoff: { type: "fixed", delay: 3000 },
        removeOnComplete: 50,
        removeOnFail: 20,
      },
    });
  }
  return monitorQueue;
};

export const enqueueMonitorJob = async (payload) => {
  const queue = getMonitorQueue();
  const jobId = `monitor-${payload.policyId}-${Date.now()}`;
  return queue.add(payload, { jobId });
};

export const closeMonitorQueue = async () => {
  if (monitorQueue) {
    await monitorQueue.close();
    monitorQueue = null;
  }
};
