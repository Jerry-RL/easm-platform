import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { syncVulnerabilities } from "../src/services/vulnerability.service.js";

dotenv.config({ path: "../.env" });
dotenv.config();

const prisma = new PrismaClient();

const seedMvp3Defaults = async () => {
  const result = await syncVulnerabilities();
  console.log(`  CVE library: ${result.total} entries (${result.created} new)`);
};

const seedMvp2Defaults = async (orgId) => {
  const policyCount = await prisma.monitorPolicy.count({ where: { orgId } });
  if (policyCount === 0) {
    await prisma.monitorPolicy.create({
      data: {
        orgId,
        name: "默认 24 小时监测",
        intervalHours: 24,
        enabled: true,
        scope: { assetStatus: ["confirmed", "pending_confirm"] },
      },
    });
    console.log("  Monitor policy: 默认 24 小时监测");
  }

  const ruleCount = await prisma.alertRule.count({ where: { orgId } });
  if (ruleCount === 0) {
    await prisma.alertRule.create({
      data: {
        orgId,
        name: "默认变更告警",
        conditions: {
          types: ["new_asset", "fingerprint_change", "title_change", "port_change", "re_exposed"],
        },
        severity: "medium",
        enabled: true,
      },
    });
    console.log("  Alert rule: 默认变更告警");
  }
};

const seed = async () => {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@example.com";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Admin@123456";
  const adminName = process.env.SEED_ADMIN_NAME || "系统管理员";

  let org = await prisma.organization.findUnique({ where: { code: "ROOT" } });

  if (org) {
    console.log("ROOT org exists, seeding MVP2/MVP3 defaults...");
    await seedMvp2Defaults(org.id);
    await seedMvp3Defaults();
    return;
  }

  org = await prisma.organization.create({
    data: {
      name: "默认集团",
      code: "ROOT",
      level: 1,
      contactName: adminName,
      contactEmail: adminEmail,
    },
  });

  const passwordHash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.create({
    data: {
      email: adminEmail,
      passwordHash,
      name: adminName,
      role: "super_admin",
      orgId: org.id,
      dataScope: "all",
    },
  });

  await seedMvp2Defaults(org.id);
  await seedMvp3Defaults();

  console.log("Seed completed:");
  console.log(`  Organization: ${org.name} (${org.code})`);
  console.log(`  Admin email:  ${adminEmail}`);
};

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
