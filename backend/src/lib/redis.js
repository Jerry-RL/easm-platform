import Redis from "ioredis";
import config from "../config/index.js";

let redisClient = null;

export const getRedis = () => {
  if (!redisClient) {
    redisClient = new Redis(config.redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 2000)),
    });

    redisClient.on("error", () => {
      // 连接失败时不抛出未捕获异常
    });
  }
  return redisClient;
};

export const pingRedis = async () => {
  if (!config.redisUrl) {
    return false;
  }

  const redis = new Redis(config.redisUrl, {
    maxRetriesPerRequest: 1,
    connectTimeout: 2000,
    retryStrategy: () => null,
  });

  redis.on("error", () => {});

  try {
    const result = await redis.ping();
    await redis.quit();
    return result === "PONG";
  } catch {
    redis.disconnect();
    return false;
  }
};

export const closeRedis = async () => {
  if (redisClient) {
    try {
      if (redisClient.status !== "end") {
        await redisClient.quit();
      }
    } catch {
      redisClient.disconnect();
    }
    redisClient = null;
  }
};

export default getRedis;
