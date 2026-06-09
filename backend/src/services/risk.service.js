import prisma from "../lib/prisma.js";
import { AppError } from "../utils/response.js";
import { assertOrgAccess, buildOrgFilter } from "../utils/orgScope.js";
import { buildOrderBy, parsePagination } from "../utils/pagination.js";
import { calculateRiskScore, severityFromScore } from "../utils/riskScoring.js";
import { findMatchingCves, syncVulnerabilities } from "./vulnerability.service.js";

const MISCONFIG_CHECKS = [
  {
    key: "phpmyadmin_exposed",
    match: (fp) => hasComponent(fp, "phpmyadmin"),
    title: "phpMyAdmin 公网暴露",
    remediation: "限制 phpMyAdmin 访问 IP，或迁移至内网/VPN 访问。",
  },
  {
    key: "jenkins_exposed",
    match: (fp) => hasComponent(fp, "jenkins"),
    title: "Jenkins 公网暴露",
    remediation: "启用 Jenkins 认证，限制管理端口访问。",
  },
  {
    key: "swagger_exposed",
    match: (fp) => hasComponent(fp, "swagger"),
    title: "Swagger UI 公网暴露",
    remediation: "生产环境关闭 Swagger UI 或增加认证。",
  },
];

const hasComponent = (fingerprint, name) => {
  const fp = fingerprint || {};
  const components = fp.components || fp.apps || [];
  const list = Array.isArray(components) ? components : [];
  const haystack = JSON.stringify(fp).toLowerCase();
  return (
    list.some((c) => (c.name || "").toLowerCase().includes(name)) ||
    haystack.includes(name)
  );
};

const formatRisk = (risk) => ({
  id: risk.id,
  orgId: risk.orgId,
  orgName: risk.organization?.name,
  assetId: risk.assetId,
  assetIdentifier: risk.asset?.identifier,
  assetDomain: risk.asset?.domain,
  type: risk.type,
  title: risk.title,
  description: risk.description,
  severity: risk.severity,
  score: risk.score ? Number(risk.score) : null,
  cveId: risk.cveId,
  status: risk.status,
  evidence: risk.evidence,
  remediation: risk.remediation,
  detectedAt: risk.detectedAt,
  fixedAt: risk.fixedAt,
  createdAt: risk.createdAt,
  vulnerability: risk.vulnerability
    ? {
        cveId: risk.vulnerability.cveId,
        title: risk.vulnerability.title,
        cvssScore: risk.vulnerability.cvssScore
          ? Number(risk.vulnerability.cvssScore)
          : null,
        references: risk.vulnerability.references,
      }
    : undefined,
});

export const listRisks = async (user, query) => {
  const { page, pageSize, skip, sortOrder } = parsePagination(query);
  const orgFilter = await buildOrgFilter(user, query.orgId);

  const where = { ...orgFilter };
  if (query.severity) where.severity = query.severity;
  if (query.status) where.status = query.status;
  if (query.assetId) where.assetId = query.assetId;
  if (query.cveId) where.cveId = query.cveId;
  if (query.type) where.type = query.type;

  const orderBy = buildOrderBy("detectedAt", sortOrder, [
    "detectedAt",
    "severity",
    "score",
    "createdAt",
  ]);

  const [items, total] = await Promise.all([
    prisma.risk.findMany({
      where,
      skip,
      take: pageSize,
      orderBy,
      include: {
        organization: { select: { name: true } },
        asset: { select: { id: true, identifier: true, domain: true } },
        vulnerability: true,
      },
    }),
    prisma.risk.count({ where }),
  ]);

  return { items: items.map(formatRisk), page, pageSize, total };
};

export const getRisk = async (user, id) => {
  const risk = await prisma.risk.findUnique({
    where: { id },
    include: {
      organization: { select: { name: true } },
      asset: true,
      vulnerability: true,
    },
  });

  if (!risk) throw new AppError(40401, "风险不存在", 404);
  await assertOrgAccess(user, risk.orgId);
  return formatRisk(risk);
};

export const updateRisk = async (user, id, payload) => {
  const risk = await prisma.risk.findUnique({ where: { id } });
  if (!risk) throw new AppError(40401, "风险不存在", 404);
  await assertOrgAccess(user, risk.orgId);

  const data = {};
  if (payload.status) {
    data.status = payload.status;
    if (payload.status === "fixed") {
      data.fixedAt = new Date();
    }
  }

  const updated = await prisma.risk.update({
    where: { id },
    data,
    include: {
      organization: { select: { name: true } },
      asset: { select: { id: true, identifier: true, domain: true } },
      vulnerability: true,
    },
  });

  return formatRisk(updated);
};

export const recalculateOrgRisks = async (user, orgId) => {
  await assertOrgAccess(user, orgId);
  await syncVulnerabilities();

  const assets = await prisma.asset.findMany({
    where: {
      orgId,
      status: { in: ["discovered", "pending_confirm", "confirmed"] },
    },
  });

  let created = 0;
  let updated = 0;

  for (const asset of assets) {
    const result = await detectRisksForAsset(asset);
    created += result.created;
    updated += result.updated;
  }

  return { orgId, assetsScanned: assets.length, created, updated };
};

export const detectRisksForAsset = async (asset) => {
  let created = 0;
  let updated = 0;

  const cves = await findMatchingCves(asset.fingerprint);

  for (const cve of cves) {
    const score = calculateRiskScore(asset, cve);
    const severity = cve.severity || severityFromScore(score);

    const existing = await prisma.risk.findFirst({
      where: { orgId: asset.orgId, assetId: asset.id, cveId: cve.cveId },
    });

    if (existing) {
      if (existing.status === "open") {
        await prisma.risk.update({
          where: { id: existing.id },
          data: { score, severity, title: cve.title, description: cve.description },
        });
        updated += 1;
      }
    } else {
      await prisma.risk.create({
        data: {
          orgId: asset.orgId,
          assetId: asset.id,
          type: "cve",
          title: cve.title || cve.cveId,
          description: cve.description,
          severity,
          score,
          cveId: cve.cveId,
          evidence: { matchedCve: cve.cveId, fingerprint: asset.fingerprint },
          remediation: `参考 ${cve.cveId} 官方补丁升级受影响组件。`,
        },
      });
      created += 1;
    }
  }

  for (const check of MISCONFIG_CHECKS) {
    if (!check.match(asset.fingerprint)) continue;

    const existing = await prisma.risk.findFirst({
      where: {
        orgId: asset.orgId,
        assetId: asset.id,
        type: "misconfig",
        title: check.title,
      },
    });

    const score = calculateRiskScore(asset, { severity: "high" });

    if (existing) {
      if (existing.status === "open") {
        await prisma.risk.update({
          where: { id: existing.id },
          data: { score, severity: "high" },
        });
        updated += 1;
      }
    } else {
      await prisma.risk.create({
        data: {
          orgId: asset.orgId,
          assetId: asset.id,
          type: "misconfig",
          title: check.title,
          description: `${asset.identifier} 存在配置风险`,
          severity: "high",
          score,
          evidence: { checkKey: check.key },
          remediation: check.remediation,
        },
      });
      created += 1;
    }
  }

  return { created, updated };
};

export const getRiskStats = async (user, query) => {
  const orgFilter = await buildOrgFilter(user, query.orgId);
  const [total, open, critical, high] = await Promise.all([
    prisma.risk.count({ where: orgFilter }),
    prisma.risk.count({ where: { ...orgFilter, status: "open" } }),
    prisma.risk.count({ where: { ...orgFilter, severity: "critical", status: "open" } }),
    prisma.risk.count({ where: { ...orgFilter, severity: "high", status: "open" } }),
  ]);

  return { total, open, critical, high };
};
