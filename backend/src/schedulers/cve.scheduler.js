import { syncVulnerabilities } from "../services/vulnerability.service.js";

const SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;

let timer = null;

export const startCveScheduler = () => {
  const runSync = async () => {
    try {
      const result = await syncVulnerabilities();
      console.log(
        `[CVE Sync] completed (${result.source}): ${result.created} created, ${result.updated} updated, ${result.total} total`,
      );
    } catch (error) {
      console.error("[CVE Sync] failed:", error.message);
    }
  };

  runSync();
  timer = setInterval(runSync, SYNC_INTERVAL_MS);
  console.log("CVE sync scheduler started (24h interval)");
};

export const stopCveScheduler = () => {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
};
