import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config();

const config = {
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
  mongodbUri: process.env.MONGODB_URI,
  concurrency: parseInt(process.env.SCANNER_CONCURRENCY || "5", 10),
  scanQueueName: "easm:scan-tasks",
  monitorQueueName: "easm:monitor-tasks",
};

export default config;
