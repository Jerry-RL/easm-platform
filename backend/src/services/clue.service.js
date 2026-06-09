import prisma from "../lib/prisma.js";
import { AppError } from "../utils/response.js";
import { assertOrgAccess, buildOrgFilter } from "../utils/orgScope.js";
import { buildOrderBy, parsePagination } from "../utils/pagination.js";

const CLUE_TYPES = ["domain", "ip_cidr", "icp_name", "cert_cn", "keyword", "email_suffix"];

export const listClues = async (user, query) => {
  const { page, pageSize, skip, sortBy, sortOrder } = parsePagination(query);
  const orgFilter = await buildOrgFilter(user, query.orgId);

  const where = {
    ...orgFilter,
    status: query.status || "active",
  };

  if (query.type) where.type = query.type;
  if (query.keyword) {
    where.OR = [
      { value: { contains: query.keyword, mode: "insensitive" } },
      { description: { contains: query.keyword, mode: "insensitive" } },
    ];
  }

  const orderBy = buildOrderBy(sortBy, sortOrder, ["createdAt", "updatedAt", "type", "value"]);

  const [items, total] = await Promise.all([
    prisma.assetClue.findMany({
      where,
      skip,
      take: pageSize,
      orderBy,
      include: {
        organization: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, name: true } },
      },
    }),
    prisma.assetClue.count({ where }),
  ]);

  return {
    items: items.map(formatClue),
    page,
    pageSize,
    total,
  };
};

export const createClue = async (user, payload) => {
  const { orgId, type, value, description, authorized, authorizedAt } = payload;

  if (!CLUE_TYPES.includes(type)) {
    throw new AppError(40001, `无效的线索类型: ${type}`, 400);
  }

  await assertOrgAccess(user, orgId);

  if (authorized !== true) {
    throw new AppError(40001, "创建线索必须确认测绘授权", 400);
  }

  try {
    const clue = await prisma.assetClue.create({
      data: {
        orgId,
        type,
        value: value.trim(),
        description,
        authorized: true,
        authorizedAt: authorizedAt ? new Date(authorizedAt) : new Date(),
        createdById: user.id,
      },
      include: {
        organization: { select: { id: true, name: true } },
      },
    });
    return formatClue(clue);
  } catch (err) {
    if (err.code === "P2002") {
      throw new AppError(40901, "该组织下已存在相同线索", 409);
    }
    throw err;
  }
};

export const updateClue = async (user, id, payload) => {
  const clue = await prisma.assetClue.findUnique({ where: { id } });
  if (!clue) {
    throw new AppError(40401, "线索不存在", 404);
  }

  await assertOrgAccess(user, clue.orgId);

  const updated = await prisma.assetClue.update({
    where: { id },
    data: {
      description: payload.description,
      authorized: payload.authorized,
      authorizedAt: payload.authorizedAt ? new Date(payload.authorizedAt) : undefined,
      status: payload.status,
    },
    include: { organization: { select: { id: true, name: true } } },
  });

  return formatClue(updated);
};

export const deleteClue = async (user, id) => {
  const clue = await prisma.assetClue.findUnique({ where: { id } });
  if (!clue) {
    throw new AppError(40401, "线索不存在", 404);
  }

  await assertOrgAccess(user, clue.orgId);

  await prisma.assetClue.update({
    where: { id },
    data: { status: "deleted" },
  });
};

const formatClue = (clue) => ({
  id: clue.id,
  orgId: clue.orgId,
  orgName: clue.organization?.name,
  type: clue.type,
  value: clue.value,
  description: clue.description,
  authorized: clue.authorized,
  authorizedAt: clue.authorizedAt,
  status: clue.status,
  createdBy: clue.createdBy,
  createdAt: clue.createdAt,
  updatedAt: clue.updatedAt,
});

export { CLUE_TYPES };
