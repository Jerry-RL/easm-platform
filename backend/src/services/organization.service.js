import prisma from "../lib/prisma.js";
import { AppError } from "../utils/response.js";
import { assertOrgAccess, getAccessibleOrgIds } from "../utils/orgScope.js";

const buildTree = (items, parentId = null) => {
  return items
    .filter((item) => item.parentId === parentId)
    .map((item) => ({
      ...item,
      children: buildTree(items, item.id),
    }));
};

export const listOrganizations = async (user, { parentId } = {}) => {
  const accessible = await getAccessibleOrgIds(user);

  const where = { status: "active" };

  if (accessible !== null) {
    where.id = { in: accessible };
  }

  if (parentId) {
    await assertOrgAccess(user, parentId);
    where.parentId = parentId;
  }

  const orgs = await prisma.organization.findMany({
    where,
    orderBy: { level: "asc" },
    include: {
      _count: { select: { assets: true, children: true } },
    },
  });

  const data = orgs.map((org) => ({
    id: org.id,
    name: org.name,
    code: org.code,
    parentId: org.parentId,
    level: org.level,
    contactName: org.contactName,
    contactEmail: org.contactEmail,
    status: org.status,
    childrenCount: org._count.children,
    assetCount: org._count.assets,
    createdAt: org.createdAt,
  }));

  if (!parentId) {
    const roots = data.filter((o) => !o.parentId || !data.some((p) => p.id === o.parentId));
    if (roots.length === 1 && data.length > 1) {
      return buildTree(data);
    }
  }

  return data;
};

export const createOrganization = async (user, payload) => {
  const { name, code, parentId, contactName, contactEmail } = payload;

  const existing = await prisma.organization.findUnique({ where: { code } });
  if (existing) {
    throw new AppError(40901, "组织编码已存在", 409);
  }

  let level = 1;
  if (parentId) {
    await assertOrgAccess(user, parentId);
    const parent = await prisma.organization.findUnique({ where: { id: parentId } });
    if (!parent) {
      throw new AppError(40401, "父组织不存在", 404);
    }
    level = parent.level + 1;
  }

  return prisma.organization.create({
    data: { name, code, parentId, level, contactName, contactEmail },
  });
};

export const updateOrganization = async (user, id, payload) => {
  await assertOrgAccess(user, id);

  const org = await prisma.organization.findUnique({ where: { id } });
  if (!org) {
    throw new AppError(40401, "组织不存在", 404);
  }

  if (payload.code && payload.code !== org.code) {
    const dup = await prisma.organization.findUnique({ where: { code: payload.code } });
    if (dup) {
      throw new AppError(40901, "组织编码已存在", 409);
    }
  }

  return prisma.organization.update({
    where: { id },
    data: {
      name: payload.name,
      code: payload.code,
      contactName: payload.contactName,
      contactEmail: payload.contactEmail,
      status: payload.status,
    },
  });
};

export const deleteOrganization = async (user, id) => {
  await assertOrgAccess(user, id);

  const childCount = await prisma.organization.count({ where: { parentId: id } });
  if (childCount > 0) {
    throw new AppError(40901, "存在子组织，无法删除", 409);
  }

  const assetCount = await prisma.asset.count({ where: { orgId: id } });
  if (assetCount > 0) {
    throw new AppError(40901, "组织下存在资产，无法删除", 409);
  }

  await prisma.organization.delete({ where: { id } });
};
