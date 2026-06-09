import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

// 复用 backend 已生成的 Prisma Client，避免 scanner 重复 generate
const { PrismaClient } = require(
  path.resolve(__dirname, "../../../backend/node_modules/@prisma/client"),
);

const prisma = new PrismaClient({
  log: ["warn", "error"],
});

export default prisma;
