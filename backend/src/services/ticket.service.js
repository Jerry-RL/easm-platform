import prisma from "../lib/prisma.js";
import { AppError } from "../utils/response.js";
import { assertOrgAccess, buildOrgFilter } from "../utils/orgScope.js";
import { buildOrderBy, parsePagination } from "../utils/pagination.js";
import { detectRisksForAsset } from "./risk.service.js";

const PRIORITY_SLA = {
  critical: 24,
  high: 72,
  medium: 168,
  low: 336,
};

const generateTicketNo = async () => {
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "");
  const prefix = `TKT-${dateStr}-`;

  const last = await prisma.ticket.findFirst({
    where: { ticketNo: { startsWith: prefix } },
    orderBy: { ticketNo: "desc" },
  });

  let seq = 1;
  if (last) {
    const parts = last.ticketNo.split("-");
    seq = Number(parts[2] || 0) + 1;
  }

  return `${prefix}${String(seq).padStart(3, "0")}`;
};

const formatTicket = (ticket) => ({
  id: ticket.id,
  orgId: ticket.orgId,
  orgName: ticket.organization?.name,
  ticketNo: ticket.ticketNo,
  title: ticket.title,
  description: ticket.description,
  priority: ticket.priority,
  status: ticket.status,
  assigneeId: ticket.assigneeId,
  assigneeName: ticket.assignee?.name,
  creatorId: ticket.creatorId,
  creatorName: ticket.creator?.name,
  slaHours: ticket.slaHours,
  dueAt: ticket.dueAt,
  closedAt: ticket.closedAt,
  verifyResult: ticket.verifyResult,
  relations: ticket.relations?.map((r) => ({
    id: r.id,
    relationType: r.relationType,
    relationId: r.relationId,
  })),
  comments: ticket.comments?.map((c) => ({
    id: c.id,
    userId: c.userId,
    userName: c.user?.name,
    content: c.content,
    createdAt: c.createdAt,
  })),
  logs: ticket.logs?.map((l) => ({
    id: Number(l.id),
    action: l.action,
    userName: l.user?.name,
    oldValue: l.oldValue,
    newValue: l.newValue,
    createdAt: l.createdAt,
  })),
  createdAt: ticket.createdAt,
  updatedAt: ticket.updatedAt,
  isOverdue:
    ticket.dueAt &&
    !["closed", "cancelled"].includes(ticket.status) &&
    new Date(ticket.dueAt) < new Date(),
});

const ticketInclude = {
  organization: { select: { name: true } },
  assignee: { select: { id: true, name: true } },
  creator: { select: { id: true, name: true } },
  relations: true,
  comments: {
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  },
  logs: {
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  },
};

const writeTicketLog = async (ticketId, userId, action, oldValue, newValue) => {
  await prisma.ticketLog.create({
    data: { ticketId, userId, action, oldValue, newValue },
  });
};

export const listTickets = async (user, query) => {
  const { page, pageSize, skip, sortOrder } = parsePagination(query);
  const orgFilter = await buildOrgFilter(user, query.orgId);

  const where = { ...orgFilter };
  if (query.status) where.status = query.status;
  if (query.priority) where.priority = query.priority;
  if (query.assigneeId) where.assigneeId = query.assigneeId;
  if (query.mine === "true") where.assigneeId = user.id;

  const orderBy = buildOrderBy("createdAt", sortOrder, [
    "createdAt",
    "dueAt",
    "priority",
  ]);

  const [items, total] = await Promise.all([
    prisma.ticket.findMany({
      where,
      skip,
      take: pageSize,
      orderBy,
      include: {
        organization: { select: { name: true } },
        assignee: { select: { id: true, name: true } },
        creator: { select: { id: true, name: true } },
        relations: true,
      },
    }),
    prisma.ticket.count({ where }),
  ]);

  return { items: items.map(formatTicket), page, pageSize, total };
};

export const getTicket = async (user, id) => {
  const ticket = await prisma.ticket.findUnique({
    where: { id },
    include: ticketInclude,
  });

  if (!ticket) throw new AppError(40401, "工单不存在", 404);
  await assertOrgAccess(user, ticket.orgId);
  return formatTicket(ticket);
};

export const createTicket = async (user, payload) => {
  const orgId = payload.orgId || user.orgId;
  await assertOrgAccess(user, orgId);

  const slaHours = payload.slaHours || PRIORITY_SLA[payload.priority] || 168;
  const dueAt = new Date(Date.now() + slaHours * 3600 * 1000);
  const ticketNo = await generateTicketNo();

  const ticket = await prisma.ticket.create({
    data: {
      orgId,
      ticketNo,
      title: payload.title,
      description: payload.description,
      priority: payload.priority || "medium",
      status: "open",
      assigneeId: payload.assigneeId,
      creatorId: user.id,
      slaHours,
      dueAt,
      relations: {
        create: [
          ...(payload.relatedAssetIds || []).map((id) => ({
            relationType: "asset",
            relationId: id,
          })),
          ...(payload.relatedRiskIds || []).map((id) => ({
            relationType: "risk",
            relationId: id,
          })),
          ...(payload.relatedAlertIds || []).map((id) => ({
            relationType: "alert",
            relationId: id,
          })),
        ],
      },
    },
    include: ticketInclude,
  });

  await writeTicketLog(ticket.id, user.id, "create", null, {
    status: "open",
    priority: ticket.priority,
  });

  for (const alertId of payload.relatedAlertIds || []) {
    await prisma.alert.updateMany({
      where: { id: alertId, orgId },
      data: { status: "ticket_created", ticketId: ticket.id },
    });
  }

  return formatTicket(ticket);
};

export const createTicketFromAlert = async (user, alertId) => {
  const alert = await prisma.alert.findUnique({
    where: { id: alertId },
    include: { asset: true },
  });

  if (!alert) throw new AppError(40401, "告警不存在", 404);
  await assertOrgAccess(user, alert.orgId);

  if (alert.ticketId) {
    throw new AppError(40001, "该告警已关联工单", 400);
  }

  const priorityMap = {
    critical: "critical",
    high: "high",
    medium: "medium",
    low: "low",
  };

  return createTicket(user, {
    orgId: alert.orgId,
    title: `[告警] ${alert.title}`,
    description: alert.description || alert.title,
    priority: priorityMap[alert.severity] || "medium",
    relatedAssetIds: alert.assetId ? [alert.assetId] : [],
    relatedAlertIds: [alert.id],
  });
};

export const updateTicket = async (user, id, payload) => {
  const ticket = await prisma.ticket.findUnique({ where: { id } });
  if (!ticket) throw new AppError(40401, "工单不存在", 404);
  await assertOrgAccess(user, ticket.orgId);

  const data = {};
  const oldStatus = ticket.status;

  if (payload.title) data.title = payload.title;
  if (payload.description !== undefined) data.description = payload.description;
  if (payload.priority) data.priority = payload.priority;
  if (payload.assigneeId !== undefined) data.assigneeId = payload.assigneeId;
  if (payload.status) {
    data.status = payload.status;
    if (payload.status === "closed") {
      data.closedAt = new Date();
    }
    if (payload.status === "pending_verify") {
      data.verifyResult = {};
    }
  }

  const updated = await prisma.ticket.update({
    where: { id },
    data,
    include: ticketInclude,
  });

  if (payload.status && payload.status !== oldStatus) {
    await writeTicketLog(id, user.id, "status_change", { status: oldStatus }, {
      status: payload.status,
    });
  }

  if (payload.assigneeId && payload.assigneeId !== ticket.assigneeId) {
    await writeTicketLog(id, user.id, "assign", { assigneeId: ticket.assigneeId }, {
      assigneeId: payload.assigneeId,
    });
  }

  return formatTicket(updated);
};

export const addComment = async (user, id, content) => {
  const ticket = await prisma.ticket.findUnique({ where: { id } });
  if (!ticket) throw new AppError(40401, "工单不存在", 404);
  await assertOrgAccess(user, ticket.orgId);

  await prisma.ticketComment.create({
    data: {
      ticketId: id,
      userId: user.id,
      content,
    },
  });

  await writeTicketLog(id, user.id, "comment", null, { content });

  return getTicket(user, id);
};

export const verifyTicket = async (user, id) => {
  const ticket = await prisma.ticket.findUnique({
    where: { id },
    include: { relations: true },
  });

  if (!ticket) throw new AppError(40401, "工单不存在", 404);
  await assertOrgAccess(user, ticket.orgId);

  const assetIds = ticket.relations
    .filter((r) => r.relationType === "asset")
    .map((r) => r.relationId);

  const riskIds = ticket.relations
    .filter((r) => r.relationType === "risk")
    .map((r) => r.relationId);

  const assets = assetIds.length
    ? await prisma.asset.findMany({ where: { id: { in: assetIds } } })
    : [];

  const recheckResults = [];
  for (const asset of assets) {
    const result = await detectRisksForAsset(asset);
    recheckResults.push({ assetId: asset.id, ...result });
  }

  const openRiskWhere = {
    orgId: ticket.orgId,
    status: "open",
  };

  const orConditions = [];
  if (assetIds.length) orConditions.push({ assetId: { in: assetIds } });
  if (riskIds.length) orConditions.push({ id: { in: riskIds } });
  if (orConditions.length) openRiskWhere.OR = orConditions;

  const openRisks = orConditions.length
    ? await prisma.risk.count({ where: openRiskWhere })
    : 0;

  const verifyResult = {
    verifiedAt: new Date().toISOString(),
    assetsChecked: assets.length,
    openRisksRemaining: openRisks,
    recheckResults,
  };

  let newStatus;
  if (openRisks === 0 && orConditions.length) {
    newStatus = "closed";
    await prisma.risk.updateMany({
      where: {
        orgId: ticket.orgId,
        OR: orConditions,
        status: { in: ["open", "accepted"] },
      },
      data: { status: "fixed", fixedAt: new Date() },
    });
  } else if (orConditions.length) {
    newStatus = "reopened";
  } else {
    newStatus = "closed";
  }

  const updated = await prisma.ticket.update({
    where: { id },
    data: {
      status: newStatus,
      verifyResult,
      closedAt: newStatus === "closed" ? new Date() : null,
    },
    include: ticketInclude,
  });

  await writeTicketLog(id, user.id, "verify", { status: ticket.status }, {
    status: newStatus,
    verifyResult,
  });

  return formatTicket(updated);
};

export const getTicketStats = async (user, query) => {
  const orgFilter = await buildOrgFilter(user, query.orgId);
  const now = new Date();

  const [total, open, pendingVerify, overdue, closed] = await Promise.all([
    prisma.ticket.count({ where: orgFilter }),
    prisma.ticket.count({ where: { ...orgFilter, status: "open" } }),
    prisma.ticket.count({ where: { ...orgFilter, status: "pending_verify" } }),
    prisma.ticket.count({
      where: {
        ...orgFilter,
        status: { notIn: ["closed", "cancelled"] },
        dueAt: { lt: now },
      },
    }),
    prisma.ticket.count({ where: { ...orgFilter, status: "closed" } }),
  ]);

  return {
    total,
    open,
    pendingVerify,
    overdue,
    closed,
    closeRate: total > 0 ? Math.round((closed / total) * 100) : 0,
  };
};
