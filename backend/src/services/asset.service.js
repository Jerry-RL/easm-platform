import prisma from "../lib/prisma.js";
import { AppError } from "../utils/response.js";
import { assertOrgAccess, buildOrgFilter } from "../utils/orgScope.js";
import { buildOrderBy, parsePagination } from "../utils/pagination.js";
import { parseFofaQuery } from "../utils/fofaParser.js";

export const listAssets = async (user, query) => {
  const { page, pageSize, skip, sortBy, sortOrder } = parsePagination(query);
  const orgFilter = await buildOrgFilter(user, query.orgId);

  const where = { ...orgFilter };

  if (query.type) where.type = query.type;
  if (query.status) where.status = query.status;
  if (query.category) where.category = query.category;

  if (query.q) {
    const fofaWhere = parseFofaQuery(query.q);
    Object.assign(where, fofaWhere);
  } else if (query.keyword) {
    where.OR = [
      { identifier: { contains: query.keyword, mode: "insensitive" } },
      { domain: { contains: query.keyword, mode: "insensitive" } },
      { title: { contains: query.keyword, mode: "insensitive" } },
      { ip: { contains: query.keyword } },
    ];
  }

  const orderBy = buildOrderBy(sortBy, sortOrder, [
    "createdAt",
    "lastSeenAt",
    "firstSeenAt",
    "identifier",
  ]);

  const [items, total] = await Promise.all([
    prisma.asset.findMany({
      where,
      skip,
      take: pageSize,
      orderBy,
      include: {
        organization: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true } },
      },
    }),
    prisma.asset.count({ where }),
  ]);

  return {
    items: items.map(formatAsset),
    page,
    pageSize,
    total,
  };
};

export const getAsset = async (user, id) => {
  const asset = await prisma.asset.findUnique({
    where: { id },
    include: {
      organization: { select: { id: true, name: true } },
      owner: { select: { id: true, name: true, email: true } },
      sourceClue: { select: { id: true, type: true, value: true } },
      changes: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });

  if (!asset) {
    throw new AppError(40401, "资产不存在", 404);
  }

  await assertOrgAccess(user, asset.orgId);
  return formatAssetDetail(asset);
};

export const updateAsset = async (user, id, payload) => {
  const asset = await prisma.asset.findUnique({ where: { id } });
  if (!asset) {
    throw new AppError(40401, "资产不存在", 404);
  }

  await assertOrgAccess(user, asset.orgId);

  const updated = await prisma.asset.update({
    where: { id },
    data: {
      status: payload.status,
      category: payload.category,
      importance: payload.importance,
      ownerId: payload.ownerId,
      businessSystem: payload.businessSystem,
    },
    include: {
      organization: { select: { id: true, name: true } },
      owner: { select: { id: true, name: true } },
    },
  });

  return formatAsset(updated);
};

export const claimAsset = async (user, id, payload) => {
  const asset = await prisma.asset.findUnique({ where: { id } });
  if (!asset) {
    throw new AppError(40401, "资产不存在", 404);
  }

  await assertOrgAccess(user, asset.orgId);

  const updated = await prisma.asset.update({
    where: { id },
    data: {
      status: "confirmed",
      category: "known",
      ownerId: payload.ownerId || user.id,
      businessSystem: payload.businessSystem,
      confirmedAt: new Date(),
      confirmedById: user.id,
    },
    include: { owner: { select: { id: true, name: true } } },
  });

  return formatAsset(updated);
};

export const ignoreAsset = async (user, id) => {
  const asset = await prisma.asset.findUnique({ where: { id } });
  if (!asset) {
    throw new AppError(40401, "资产不存在", 404);
  }

  await assertOrgAccess(user, asset.orgId);

  const updated = await prisma.asset.update({
    where: { id },
    data: { status: "ignored", category: "invalid" },
  });

  return formatAsset(updated);
};

export const exportAssets = async (user, payload) => {
  const orgFilter = await buildOrgFilter(user, payload.filters?.orgId);

  const where = {
    ...orgFilter,
    ...(payload.filters?.status ? { status: payload.filters.status } : {}),
    ...(payload.filters?.type ? { type: payload.filters.type } : {}),
  };

  const assets = await prisma.asset.findMany({
    where,
    take: 10000,
    orderBy: { lastSeenAt: "desc" },
    include: {
      organization: { select: { name: true } },
      owner: { select: { name: true } },
    },
  });

  const fields = payload.fields || [
    "identifier",
    "type",
    "domain",
    "ip",
    "port",
    "status",
    "category",
    "lastSeenAt",
  ];

  const header = fields.join(",");
  const rows = assets.map((asset) => {
    const formatted = formatAsset(asset);
    return fields
      .map((field) => {
        let val = formatted[field];
        if (field === "orgName") val = asset.organization?.name;
        if (field === "ownerName") val = asset.owner?.name;
        if (val === null || val === undefined) return "";
        const str = typeof val === "object" ? JSON.stringify(val) : String(val);
        return `"${str.replace(/"/g, '""')}"`;
      })
      .join(",");
  });

  return {
    filename: `assets_export_${Date.now()}.csv`,
    content: [header, ...rows].join("\n"),
    count: assets.length,
  };
};

const formatAsset = (asset) => ({
  id: asset.id,
  orgId: asset.orgId,
  orgName: asset.organization?.name,
  type: asset.type,
  identifier: asset.identifier,
  domain: asset.domain,
  ip: asset.ip,
  port: asset.port,
  protocol: asset.protocol,
  title: asset.title,
  fingerprint: asset.fingerprint,
  status: asset.status,
  category: asset.category,
  importance: asset.importance,
  ownerId: asset.ownerId,
  ownerName: asset.owner?.name,
  businessSystem: asset.businessSystem,
  firstSeenAt: asset.firstSeenAt,
  lastSeenAt: asset.lastSeenAt,
  confirmedAt: asset.confirmedAt,
  createdAt: asset.createdAt,
});

const formatAssetDetail = (asset) => ({
  ...formatAsset(asset),
  sslCert: asset.sslCert,
  sourceClue: asset.sourceClue,
  changes: asset.changes?.map((c) => ({
    id: c.id,
    changeType: c.changeType,
    fieldName: c.fieldName,
    oldValue: c.oldValue,
    newValue: c.newValue,
    createdAt: c.createdAt,
  })),
});
