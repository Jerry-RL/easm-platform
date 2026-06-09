/**
 * 平台验证脚本 — 可在无 Docker 时运行单元测试 + NVD 连通性检测
 * 有 Docker/DB 时额外执行端到端 API 验证
 *
 * 用法: node --env-file=../.env scripts/verify-platform.js
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseNvdResponse } from "../src/lib/nvdClient.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");

const results = [];

const log = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  const icon = ok ? "✓" : "✗";
  console.log(`${icon} ${name}${detail ? ` — ${detail}` : ""}`);
};

const runCommand = (cmd, args, cwd) =>
  new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, shell: true, stdio: "pipe" });
    let stdout = "";
    child.stdout.on("data", (d) => { stdout += d; });
    child.on("close", (code) => resolve({ code, stdout }));
  });

const checkNvdConnectivity = async () => {
  try {
    const keyword = "apache";
    const url = `https://services.nvd.nist.gov/rest/json/cves/2.0?keywordSearch=${keyword}&resultsPerPage=3`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      log("NVD API 连通性", false, `HTTP ${res.status}`);
      return;
    }

    const json = await res.json();
    const parsed = parseNvdResponse(json);
    log("NVD API 连通性", parsed.length > 0, `获取 ${parsed.length} 条 CVE（keyword=${keyword}）`);
  } catch (error) {
    log("NVD API 连通性", false, error.message);
  }
};

const checkDatabase = async () => {
  try {
    const { default: prisma } = await import("../src/lib/prisma.js");
    await prisma.$connect();
    const count = await prisma.organization.count();
    await prisma.$disconnect();
    log("PostgreSQL 连接", true, `${count} 个组织`);
    return true;
  } catch (error) {
    log("PostgreSQL 连接", false, error.message);
    return false;
  }
};

const checkE2eApi = async () => {
  const base = process.env.VITE_API_BASE_URL || "http://localhost:3000/api/v1";
  const email = process.env.SEED_ADMIN_EMAIL || "admin@example.com";
  const password = process.env.SEED_ADMIN_PASSWORD || "Admin@123456";

  try {
    const healthRes = await fetch(`${base}/health`, { signal: AbortSignal.timeout(5000) });
    if (!healthRes.ok) {
      log("API 健康检查", false, `HTTP ${healthRes.status}`);
      return;
    }
    const health = await healthRes.json();
    log("API 健康检查", health.data?.status === "healthy", health.data?.status || "unknown");

    const loginRes = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(5000),
    });

    if (!loginRes.ok) {
      log("API 登录", false, `HTTP ${loginRes.status}`);
      return;
    }

    const loginJson = await loginRes.json();
    const token = loginJson.data?.accessToken;
    if (!token) {
      log("API 登录", false, "无 token");
      return;
    }
    log("API 登录", true, email);

    const headers = { Authorization: `Bearer ${token}` };

    const endpoints = [
      { name: "风险统计", url: `${base}/risks/stats` },
      { name: "工单统计", url: `${base}/tickets/stats` },
      { name: "CVE 状态", url: `${base}/vulnerabilities/status` },
      { name: "攻击路径", url: `${base}/attack-paths?pageSize=1` },
    ];

    for (const ep of endpoints) {
      const res = await fetch(ep.url, { headers, signal: AbortSignal.timeout(5000) });
      log(`E2E ${ep.name}`, res.ok, res.ok ? "OK" : `HTTP ${res.status}`);
    }

    const syncRes = await fetch(`${base}/vulnerabilities/sync`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ useNvd: true }),
      signal: AbortSignal.timeout(60000),
    });
    if (syncRes.ok) {
      const syncJson = await syncRes.json();
      log("E2E CVE 同步", true, `source=${syncJson.data?.source}, total=${syncJson.data?.total}`);
    } else {
      log("E2E CVE 同步", false, `HTTP ${syncRes.status}`);
    }

    const riskRecalcRes = await fetch(`${base}/risks/recalculate`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({}),
      signal: AbortSignal.timeout(30000),
    });
    if (riskRecalcRes.ok) {
      const riskJson = await riskRecalcRes.json();
      log("E2E 风险重算", true, `assets=${riskJson.data?.assetsScanned ?? 0}`);
    } else {
      log("E2E 风险重算", false, `HTTP ${riskRecalcRes.status}`);
    }

    const pathCalcRes = await fetch(`${base}/attack-paths/calculate`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({}),
      signal: AbortSignal.timeout(60000),
    });
    if (pathCalcRes.ok) {
      const pathJson = await pathCalcRes.json();
      log("E2E 攻击路径计算", true, `paths=${pathJson.data?.pathsCreated ?? 0}`);
    } else {
      log("E2E 攻击路径计算", false, `HTTP ${pathCalcRes.status}`);
    }

    const pathListRes = await fetch(`${base}/attack-paths?pageSize=5`, {
      headers,
      signal: AbortSignal.timeout(5000),
    });
    if (pathListRes.ok) {
      const pathListJson = await pathListRes.json();
      const total = pathListJson.meta?.total ?? pathListJson.data?.length ?? 0;
      log("E2E 攻击路径列表", true, `${total} 条路径`);
    } else {
      log("E2E 攻击路径列表", false, `HTTP ${pathListRes.status}`);
    }
  } catch (error) {
    log("E2E API", false, error.message);
  }
};

const main = async () => {
  console.log("\n=== EASM Platform 验证 ===\n");

  const testRun = await runCommand("npm", ["test"], path.resolve(root, "backend"));
  log("后端单元测试", testRun.code === 0, testRun.code === 0 ? "全部通过" : "存在失败");

  await checkNvdConnectivity();

  const dbOk = await checkDatabase();
  if (dbOk) {
    await checkE2eApi();
  } else {
    log("E2E API 验证", false, "跳过（需 Docker: npm run dev:infra && npm run db:setup && npm run dev:api）");
  }

  console.log("\n--- 汇总 ---");
  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok);
  console.log(`通过 ${passed}/${results.length}`);
  if (failed.length) {
    console.log("未通过项:");
    failed.forEach((f) => console.log(`  - ${f.name}: ${f.detail}`));
  }

  process.exit(failed.length ? 1 : 0);
};

main();
