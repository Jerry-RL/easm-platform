import prisma from "../lib/prisma.js";
import { AppError } from "../utils/response.js";
import { assertOrgAccess, buildOrgFilter } from "../utils/orgScope.js";
import { buildOrderBy, parsePagination } from "../utils/pagination.js";
import { sendAlertNotification } from "./notification.service.js";

const ALERT_TYPES = [
  "new_asset",
  "port_change",
  "fingerprint_change",
  "cert_change",
  "re_exposed",
  "title_change",
];

const SEVERITY_MAP = {
  new_asset: "medium",
  port_change: "high",
  fingerprint_change: "medium",
  cert_change: "medium",
  re_exposed: "high",
  title_change: "low",
};

export const listAlerts = async (user, query) => {
  const { page, pageSize, skip, sortOrder } = parsePagination(query);
  const orgFilter = await buildOrgFilter(user, query.orgId);

  const where = { ...orgFilter };
  if (query.status) where.status = query.status;
  if (query.severity) where.severity = query.severity;
  if (query.type) where.type = query.type;

  const orderBy = buildOrderBy("createdAt", sortOrder, ["createdAt", "severity"]);

  const [items, total] = await Promise.all([
    prisma.alert.findMany({
      where,
      skip,
      take: pageSize,
      orderBy,
      include: {
        asset: { select: { id: true, identifier: true, domain: true } },
        organization: { select: { name: true } },
      },
    }),
    prisma.alert.count({ where }),
  ]);

  return {
    items: items.map(formatAlert),
    page,
    pageSize,
    total,
  };
};

export const getAlert = async (user, id) => {
  const alert = await prisma.alert.findUnique({
    where: { id },
    include: {
      asset: true,
      organization: { select: { name: true } },
      rule: { select: { id: true, name: true } },
    },
  });

  if (!alert) throw new AppError(40401, "告警不存在", 404);
  await assertOrgAccess(user, alert.orgId);
  return formatAlert(alert);
};

export const updateAlert = async (user, id, payload) => {
  const alert = await prisma.alert.findUnique({ where: { id } });
  if (!alert) throw new AppError(40401, "告警不存在", 404);

  await assertOrgAccess(user, alert.orgId);

  const updated = await prisma.alert.update({
    where: { id },
    data: {
      status: payload.status,
      acknowledgedBy: payload.status === "acknowledged" ? user.id : undefined,
      acknowledgedAt: payload.status === "acknowledged" ? new Date() : undefined,
    },
    include: { asset: { select: { identifier: true } } },
  });

  return formatAlert(updated);
};

export const markFalsePositive = async (user, id, reason) => {
  const alert = await prisma.alert.findUnique({ where: { id } });
  if (!alert) throw new AppError(40401, "告警不存在", 404);

  await assertOrgAccess(user, alert.orgId);

  const updated = await prisma.alert.update({
    where: { id },
    data: {
      status: "false_positive",
      detail: { ...(alert.detail || {}), falsePositiveReason: reason },
    },
  });

  return formatAlert(updated);
};

export const listAlertRules = async (user, query) => {
  const orgFilter = await buildOrgFilter(user, query.orgId);
  return prisma.alertRule.findMany({
    where: orgFilter,
    orderBy: { createdAt: "desc" },
  });
};

export const createAlertRule = async (user, payload) => {
  await assertOrgAccess(user, payload.orgId);

  return prisma.alertRule.create({
    data: {
      orgId: payload.orgId,
      name: payload.name,
      conditions: payload.conditions || { types: ALERT_TYPES },
      severity: payload.severity || "medium",
      enabled: payload.enabled !== false,
    },
  });
};

export const updateAlertRule = async (user, id, payload) => {
  const rule = await prisma.alertRule.findUnique({ where: { id } });
  if (!rule) throw new AppError(40401, "告警规则不存在", 404);

  await assertOrgAccess(user, rule.orgId);

  return prisma.alertRule.update({
    where: { id },
    data: {
      name: payload.name,
      conditions: payload.conditions,
      severity: payload.severity,
      enabled: payload.enabled,
    },
  });
};

export const deleteAlertRule = async (user, id) => {
  const rule = await prisma.alertRule.findUnique({ where: { id } });
  if (!rule) throw new AppError(40401, "告警规则不存在", 404);

  await assertOrgAccess(user, rule.orgId);
  await prisma.alertRule.delete({ where: { id } });
};

/**
 * 由 Scanner 或监测任务调用 — 创建告警并通知
 */
export const createAlertFromChange = async ({
  orgId,
  assetId,
  type,
  title,
  description,
  detail,
}) => {
  const rules = await prisma.alertRule.findMany({
    where: { orgId, enabled: true },
  });

  const allowedTypes = rules.length
    ? rules.flatMap((r) => r.conditions?.types || ALERT_TYPES)
    : ALERT_TYPES;

  if (!allowedTypes.includes(type)) {
    return null;
  }

  const oneHourAgo = new Date(Date.now() - 3600 * 1000);
  const existing = await prisma.alert.findFirst({
    where: {
      orgId,
      assetId,
      type,
      status: "open",
      createdAt: { gte: oneHourAgo },
    },
  });

  if (existing) {
    return existing;
  }

  const matchingRule = rules.find((r) =>
    (r.conditions?.types || ALERT_TYPES).includes(type),
  );

  const alert = await prisma.alert.create({
    data: {
      orgId,
      assetId,
      type,
      severity: matchingRule?.severity || SEVERITY_MAP[type] || "medium",
      status: "open",
      title,
      description,
      detail: detail || {},
      ruleId: matchingRule?.id,
    },
    include: { asset: { select: { identifier: true } } },
  });

  sendAlertNotification(orgId, alert).catch((err) => {
    console.error("Notification failed:", err.message);
  });

  return alert;
};

const formatAlert = (alert) => ({
  id: alert.id,
  orgId: alert.orgId,
  orgName: alert.organization?.name,
  assetId: alert.assetId,
  assetIdentifier: alert.asset?.identifier,
  type: alert.type,
  severity: alert.severity,
  status: alert.status,
  title: alert.title,
  description: alert.description,
  detail: alert.detail,
  ruleId: alert.ruleId,
  ruleName: alert.rule?.name,
  acknowledgedAt: alert.acknowledgedAt,
  createdAt: alert.createdAt,
  updatedAt: alert.updatedAt,
});

export { ALERT_TYPES };
