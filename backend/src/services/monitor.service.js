import prisma from "../lib/prisma.js";
import { AppError } from "../utils/response.js";
import { assertOrgAccess, buildOrgFilter } from "../utils/orgScope.js";
import { buildOrderBy, parsePagination } from "../utils/pagination.js";
import { enqueueMonitorJob } from "../queues/monitor.queue.js";

export const listPolicies = async (user, query) => {
  const orgFilter = await buildOrgFilter(user, query.orgId);

  return prisma.monitorPolicy.findMany({
    where: orgFilter,
    orderBy: { createdAt: "desc" },
    include: { organization: { select: { id: true, name: true } } },
  });
};

export const createPolicy = async (user, payload) => {
  const { orgId, name, intervalHours, enabled, scope } = payload;
  await assertOrgAccess(user, orgId);

  return prisma.monitorPolicy.create({
    data: {
      orgId,
      name,
      intervalHours: intervalHours || 24,
      enabled: enabled !== false,
      scope: scope || { assetStatus: ["confirmed", "pending_confirm"] },
    },
  });
};

export const updatePolicy = async (user, id, payload) => {
  const policy = await prisma.monitorPolicy.findUnique({ where: { id } });
  if (!policy) throw new AppError(40401, "监测策略不存在", 404);

  await assertOrgAccess(user, policy.orgId);

  return prisma.monitorPolicy.update({
    where: { id },
    data: {
      name: payload.name,
      intervalHours: payload.intervalHours,
      enabled: payload.enabled,
      scope: payload.scope,
    },
  });
};

export const deletePolicy = async (user, id) => {
  const policy = await prisma.monitorPolicy.findUnique({ where: { id } });
  if (!policy) throw new AppError(40401, "监测策略不存在", 404);

  await assertOrgAccess(user, policy.orgId);
  await prisma.monitorPolicy.delete({ where: { id } });
};

export const runPolicyNow = async (user, id) => {
  const policy = await prisma.monitorPolicy.findUnique({ where: { id } });
  if (!policy) throw new AppError(40401, "监测策略不存在", 404);

  await assertOrgAccess(user, policy.orgId);
  await dispatchMonitorJob(policy);
  return { message: "监测任务已入队" };
};

export const dispatchMonitorJob = async (policy) => {
  const scope = policy.scope || {};
  const assetStatus = scope.assetStatus || ["confirmed", "pending_confirm"];

  const assets = await prisma.asset.findMany({
    where: {
      orgId: policy.orgId,
      status: { in: assetStatus },
    },
    select: { id: true, domain: true, ip: true, port: true, identifier: true },
    take: 500,
  });

  if (assets.length === 0) {
    await prisma.monitorPolicy.update({
      where: { id: policy.id },
      data: { lastRunAt: new Date() },
    });
    return { assetCount: 0 };
  }

  await enqueueMonitorJob({
    policyId: policy.id,
    orgId: policy.orgId,
    assets,
  });

  await prisma.monitorPolicy.update({
    where: { id: policy.id },
    data: { lastRunAt: new Date() },
  });

  return { assetCount: assets.length };
};

export const checkDuePolicies = async () => {
  const policies = await prisma.monitorPolicy.findMany({
    where: { enabled: true },
  });

  const now = Date.now();
  let dispatched = 0;

  for (const policy of policies) {
    const intervalMs = policy.intervalHours * 3600 * 1000;
    const lastRun = policy.lastRunAt ? policy.lastRunAt.getTime() : 0;

    if (now - lastRun >= intervalMs) {
      await dispatchMonitorJob(policy);
      dispatched += 1;
    }
  }

  return dispatched;
};

export const listAssetChanges = async (user, query) => {
  const { page, pageSize, skip, sortOrder } = parsePagination(query);
  const orgFilter = await buildOrgFilter(user, query.orgId);

  const where = {};
  if (Object.keys(orgFilter).length > 0) {
    where.asset = orgFilter;
  }

  if (query.changeType) where.changeType = query.changeType;
  if (query.startDate || query.endDate) {
    where.createdAt = {};
    if (query.startDate) where.createdAt.gte = new Date(query.startDate);
    if (query.endDate) where.createdAt.lte = new Date(query.endDate);
  }

  const orderBy = buildOrderBy("createdAt", sortOrder, ["createdAt"]);

  const [items, total] = await Promise.all([
    prisma.assetChange.findMany({
      where,
      skip,
      take: pageSize,
      orderBy,
      include: {
        asset: {
          select: {
            id: true,
            identifier: true,
            domain: true,
            orgId: true,
            organization: { select: { name: true } },
          },
        },
      },
    }),
    prisma.assetChange.count({ where }),
  ]);

  return {
    items: items.map((c) => ({
      id: c.id,
      assetId: c.assetId,
      assetIdentifier: c.asset?.identifier,
      assetDomain: c.asset?.domain,
      orgName: c.asset?.organization?.name,
      changeType: c.changeType,
      fieldName: c.fieldName,
      oldValue: c.oldValue,
      newValue: c.newValue,
      detectedBy: c.detectedBy,
      createdAt: c.createdAt,
    })),
    page,
    pageSize,
    total,
  };
};
