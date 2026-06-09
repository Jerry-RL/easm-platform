import prisma from "../lib/prisma.js";
import { AppError } from "../utils/response.js";
import { assertOrgAccess, buildOrgFilter } from "../utils/orgScope.js";
import { buildOrderBy, parsePagination } from "../utils/pagination.js";
import { enqueueScanTask } from "../queues/scan.queue.js";

export const listScanTasks = async (user, query) => {
  const { page, pageSize, skip, sortBy, sortOrder } = parsePagination(query);
  const orgFilter = await buildOrgFilter(user, query.orgId);

  const where = { ...orgFilter };
  if (query.status) where.status = query.status;

  const orderBy = buildOrderBy(sortBy, sortOrder, ["createdAt", "startedAt", "finishedAt"]);

  const [items, total] = await Promise.all([
    prisma.scanTask.findMany({
      where,
      skip,
      take: pageSize,
      orderBy,
      include: {
        organization: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
        taskClues: { include: { clue: { select: { id: true, type: true, value: true } } } },
      },
    }),
    prisma.scanTask.count({ where }),
  ]);

  return {
    items: items.map(formatTask),
    page,
    pageSize,
    total,
  };
};

export const getScanTask = async (user, id) => {
  const task = await prisma.scanTask.findUnique({
    where: { id },
    include: {
      organization: { select: { id: true, name: true } },
      createdBy: { select: { id: true, name: true } },
      taskClues: { include: { clue: true } },
      logs: { orderBy: { createdAt: "desc" }, take: 50 },
    },
  });

  if (!task) {
    throw new AppError(40401, "测绘任务不存在", 404);
  }

  await assertOrgAccess(user, task.orgId);
  return formatTaskDetail(task);
};

export const createScanTask = async (user, payload) => {
  const { orgId, name, clueIds, scanTypes, options, schedule } = payload;

  await assertOrgAccess(user, orgId);

  const clues = await prisma.assetClue.findMany({
    where: {
      id: { in: clueIds },
      orgId,
      status: "active",
      authorized: true,
    },
  });

  if (clues.length !== clueIds.length) {
    throw new AppError(40001, "部分线索不存在、未授权或不属于该组织", 400);
  }

  const task = await prisma.scanTask.create({
    data: {
      orgId,
      name,
      status: "pending",
      scanTypes: scanTypes || ["subdomain", "portscan", "fingerprint"],
      options: options || {},
      scheduleType: schedule?.type || "once",
      cronExpr: schedule?.cron || null,
      createdById: user.id,
      taskClues: {
        create: clueIds.map((clueId) => ({ clueId })),
      },
    },
    include: {
      taskClues: { include: { clue: true } },
    },
  });

  await prisma.scanTaskLog.create({
    data: {
      taskId: task.id,
      level: "info",
      step: "create",
      message: `任务已创建，关联 ${clueIds.length} 条线索`,
    },
  });

  await enqueueScanTask(task.id, {
    orgId: task.orgId,
    clues: clues.map((c) => ({
      id: c.id,
      type: c.type,
      value: c.value,
    })),
  });

  return formatTask(task);
};

export const cancelScanTask = async (user, id) => {
  const task = await prisma.scanTask.findUnique({ where: { id } });
  if (!task) {
    throw new AppError(40401, "测绘任务不存在", 404);
  }

  await assertOrgAccess(user, task.orgId);

  if (!["pending", "running"].includes(task.status)) {
    throw new AppError(40001, "当前状态无法取消", 400);
  }

  const updated = await prisma.scanTask.update({
    where: { id },
    data: { status: "cancelled", finishedAt: new Date() },
  });

  return formatTask(updated);
};

export const retryScanTask = async (user, id) => {
  const task = await prisma.scanTask.findUnique({
    where: { id },
    include: { taskClues: { include: { clue: true } } },
  });

  if (!task) {
    throw new AppError(40401, "测绘任务不存在", 404);
  }

  await assertOrgAccess(user, task.orgId);

  if (task.status !== "failed") {
    throw new AppError(40001, "仅失败任务可重试", 400);
  }

  const clues = task.taskClues.map((tc) => tc.clue).filter((c) => c.authorized);

  const updated = await prisma.scanTask.update({
    where: { id },
    data: {
      status: "pending",
      errorMessage: null,
      progress: {},
      startedAt: null,
      finishedAt: null,
    },
    include: { taskClues: { include: { clue: true } } },
  });

  await enqueueScanTask(task.id, {
    orgId: task.orgId,
    clues: clues.map((c) => ({ id: c.id, type: c.type, value: c.value })),
  });

  return formatTask(updated);
};

const formatTask = (task) => ({
  id: task.id,
  orgId: task.orgId,
  orgName: task.organization?.name,
  name: task.name,
  status: task.status,
  scanTypes: task.scanTypes,
  options: task.options,
  progress: task.progress,
  stats: task.stats,
  errorMessage: task.errorMessage,
  clues: task.taskClues?.map((tc) => ({
    id: tc.clue?.id,
    type: tc.clue?.type,
    value: tc.clue?.value,
  })),
  startedAt: task.startedAt,
  finishedAt: task.finishedAt,
  createdBy: task.createdBy,
  createdAt: task.createdAt,
});

const formatTaskDetail = (task) => ({
  ...formatTask(task),
  logs: task.logs?.map((log) => ({
    id: log.id,
    level: log.level,
    step: log.step,
    message: log.message,
    createdAt: log.createdAt,
  })),
});
