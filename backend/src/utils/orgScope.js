import prisma from "../lib/prisma.js";
import { AppError } from "./response.js";

const collectDescendantIds = async (orgId) => {
  const ids = [orgId];
  const children = await prisma.organization.findMany({
    where: { parentId: orgId, status: "active" },
    select: { id: true },
  });

  for (const child of children) {
    const childIds = await collectDescendantIds(child.id);
    ids.push(...childIds);
  }

  return ids;
};

export const getAccessibleOrgIds = async (user) => {
  if (!user?.orgId) {
    throw new AppError(40301, "无组织权限", 403);
  }

  if (user.role === "super_admin" && user.dataScope === "all") {
    return null;
  }

  if (user.dataScope === "org_only") {
    return [user.orgId];
  }

  return collectDescendantIds(user.orgId);
};

export const assertOrgAccess = async (user, orgId) => {
  const accessible = await getAccessibleOrgIds(user);

  if (accessible === null) {
    return;
  }

  if (!accessible.includes(orgId)) {
    throw new AppError(40301, "无权访问该组织数据", 403);
  }
};

export const buildOrgFilter = async (user, orgIdQuery) => {
  const accessible = await getAccessibleOrgIds(user);

  if (orgIdQuery) {
    await assertOrgAccess(user, orgIdQuery);
    return { orgId: orgIdQuery };
  }

  if (accessible === null) {
    return {};
  }

  return { orgId: { in: accessible } };
};
