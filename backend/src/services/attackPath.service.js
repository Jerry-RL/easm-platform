import prisma from "../lib/prisma.js";
import { AppError } from "../utils/response.js";
import { assertOrgAccess, buildOrgFilter } from "../utils/orgScope.js";
import { buildOrderBy, parsePagination } from "../utils/pagination.js";
import { buildAdjacency, findPathsBfs, scorePath } from "../utils/graphPath.js";
import { buildOrgRelations } from "./assetRelation.service.js";

const formatPath = (path) => ({
  id: path.id,
  orgId: path.orgId,
  orgName: path.organization?.name,
  name: path.name,
  entryAssetId: path.entryAssetId,
  targetAssetId: path.targetAssetId,
  entryIdentifier: path.entryAsset?.identifier,
  targetIdentifier: path.targetAsset?.identifier,
  pathNodes: path.pathNodes,
  pathEdges: path.pathEdges,
  riskScore: path.riskScore ? Number(path.riskScore) : null,
  calculatedAt: path.calculatedAt,
});

export const listAttackPaths = async (user, query) => {
  const { page, pageSize, skip, sortOrder } = parsePagination(query);
  const orgFilter = await buildOrgFilter(user, query.orgId);

  const orderBy = buildOrderBy("calculatedAt", sortOrder, [
    "riskScore",
    "calculatedAt",
  ]);

  const [items, total] = await Promise.all([
    prisma.attackPath.findMany({
      where: orgFilter,
      skip,
      take: pageSize,
      orderBy,
      include: {
        organization: { select: { name: true } },
        entryAsset: { select: { id: true, identifier: true, domain: true } },
        targetAsset: { select: { id: true, identifier: true, domain: true } },
      },
    }),
    prisma.attackPath.count({ where: orgFilter }),
  ]);

  return { items: items.map(formatPath), page, pageSize, total };
};

export const getAttackPath = async (user, id) => {
  const path = await prisma.attackPath.findUnique({
    where: { id },
    include: {
      organization: { select: { name: true } },
      entryAsset: {
        select: {
          id: true,
          identifier: true,
          domain: true,
          ip: true,
          port: true,
          importance: true,
          fingerprint: true,
        },
      },
      targetAsset: {
        select: {
          id: true,
          identifier: true,
          domain: true,
          ip: true,
          port: true,
          importance: true,
          fingerprint: true,
        },
      },
    },
  });

  if (!path) throw new AppError(40401, "攻击路径不存在", 404);
  await assertOrgAccess(user, path.orgId);

  const nodeIds = (path.pathNodes || []).map((n) => n.id || n);
  const assets = nodeIds.length
    ? await prisma.asset.findMany({
        where: { id: { in: nodeIds } },
        select: {
          id: true,
          identifier: true,
          domain: true,
          ip: true,
          port: true,
          importance: true,
          category: true,
        },
      })
    : [];

  const risks = nodeIds.length
    ? await prisma.risk.findMany({
        where: { assetId: { in: nodeIds }, status: "open" },
        select: { assetId: true, severity: true, score: true, title: true, cveId: true },
      })
    : [];

  return {
    ...formatPath(path),
    graph: {
      nodes: assets.map((a) => ({
        ...a,
        risks: risks.filter((r) => r.assetId === a.id),
      })),
      edges: path.pathEdges || [],
    },
  };
};

export const calculateAttackPaths = async (user, orgId) => {
  await assertOrgAccess(user, orgId);

  await buildOrgRelations(user, orgId);

  const [relations, assets, openRisks] = await Promise.all([
    prisma.assetRelation.findMany({
      where: {
        sourceAsset: { orgId },
      },
      select: {
        id: true,
        sourceAssetId: true,
        targetAssetId: true,
        relationType: true,
        weight: true,
      },
    }),
    prisma.asset.findMany({
      where: { orgId, status: { not: "ignored" } },
      select: {
        id: true,
        identifier: true,
        category: true,
        importance: true,
        status: true,
      },
    }),
    prisma.risk.findMany({
      where: { orgId, status: "open" },
      select: { assetId: true, score: true, severity: true },
    }),
  ]);

  const riskByAsset = new Map();
  for (const risk of openRisks) {
    const prev = riskByAsset.get(risk.assetId) || 0;
    riskByAsset.set(risk.assetId, Math.max(prev, Number(risk.score) || 30));
  }

  const assetMap = new Map(assets.map((a) => [a.id, a]));

  const entryIds = assets
    .filter(
      (a) =>
        a.category === "shadow" ||
        a.status === "discovered" ||
        riskByAsset.has(a.id),
    )
    .map((a) => a.id);

  const targetIds = assets
    .filter(
      (a) =>
        a.importance === "critical" ||
        a.importance === "high" ||
        (riskByAsset.get(a.id) || 0) >= 60,
    )
    .map((a) => a.id);

  if (entryIds.length === 0 || targetIds.length === 0) {
    return { orgId, pathsCreated: 0, message: "入口或目标资产不足，请先完成测绘与风险检测" };
  }

  const edges = relations.map((r) => ({
    id: r.id,
    source: r.sourceAssetId,
    target: r.targetAssetId,
    relationType: r.relationType,
    weight: r.weight,
  }));

  const adjacency = buildAdjacency(edges);
  const rawPaths = findPathsBfs({
    adjacency,
    entryIds,
    targetIds,
    maxDepth: 4,
    maxPaths: 30,
  });

  await prisma.attackPath.deleteMany({ where: { orgId } });

  let pathsCreated = 0;
  for (const raw of rawPaths) {
    if (raw.entryId === raw.targetId) continue;

    const nodeScores = raw.nodes.map((id) => {
      const asset = assetMap.get(id);
      const riskScore = riskByAsset.get(id) || 0;
      const importanceBonus =
        asset?.importance === "critical" ? 20 : asset?.importance === "high" ? 10 : 0;
      return riskScore + importanceBonus;
    });

    const pathScore = scorePath(nodeScores);
    const entryAsset = assetMap.get(raw.entryId);
    const targetAsset = assetMap.get(raw.targetId);

    await prisma.attackPath.create({
      data: {
        orgId,
        name: `${entryAsset?.identifier || raw.entryId} → ${targetAsset?.identifier || raw.targetId}`,
        entryAssetId: raw.entryId,
        targetAssetId: raw.targetId,
        pathNodes: raw.nodes.map((id) => {
          const a = assetMap.get(id);
          return {
            id,
            identifier: a?.identifier,
            category: a?.category,
            importance: a?.importance,
          };
        }),
        pathEdges: raw.edges,
        riskScore: pathScore,
      },
    });
    pathsCreated += 1;
  }

  return { orgId, pathsCreated, entries: entryIds.length, targets: targetIds.length };
};
