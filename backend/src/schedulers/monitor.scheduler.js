import { checkDuePolicies } from "../services/monitor.service.js";

const CHECK_INTERVAL_MS = 60 * 1000;

let timer = null;

export const startMonitorScheduler = () => {
  if (timer) return;

  console.log("[scheduler] Monitor scheduler started (check every 60s)");

  timer = setInterval(async () => {
    try {
      const count = await checkDuePolicies();
      if (count > 0) {
        console.log(`[scheduler] Dispatched ${count} monitor job(s)`);
      }
    } catch (err) {
      console.error("[scheduler] Monitor check failed:", err.message);
    }
  }, CHECK_INTERVAL_MS);
};

export const stopMonitorScheduler = () => {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
};
