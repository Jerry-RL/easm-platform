import prisma from "../lib/prisma.js";
import { AppError } from "../utils/response.js";
import { assertOrgAccess } from "../utils/orgScope.js";

const ipToCSegment = (ip) => {
  if (!ip || !ip.includes(".")) return null;
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
};

const upsertRelation = async (sourceId, targetId, relationType, weight = 1) => {
  if (sourceId === targetId) return;

  await prisma.assetRelation.upsert({
    where: {
      sourceAssetId_targetAssetId_relationType: {
        sourceAssetId: sourceId,
        targetAssetId: targetId,
        relationType,
      },
    },
    create: { sourceAssetId: sourceId, targetAssetId: targetId, relationType, weight },
    update: { weight },
  });
};

export const buildAssetRelations = async (user, assetId) => {
  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) throw new AppError(40401, "资产不存在", 404);
  await assertOrgAccess(user, asset.orgId);

  let created = 0;

  if (asset.ip) {
    const sameIp = await prisma.asset.findMany({
      where: {
        orgId: asset.orgId,
        ip: asset.ip,
        id: { not: asset.id },
      },
      take: 50,
    });

    for (const other of sameIp) {
      await upsertRelation(asset.id, other.id, "same_ip", 3);
      created += 1;
    }

    const cSegment = ipToCSegment(asset.ip);
    if (cSegment) {
      const prefix = cSegment.replace(".0/24", "");
      const cSegmentAssets = await prisma.asset.findMany({
        where: {
          orgId: asset.orgId,
          ip: { startsWith: prefix },
          id: { not: asset.id },
        },
        take: 100,
      });

      for (const other of cSegmentAssets) {
        await upsertRelation(asset.id, other.id, "c_segment", 1);
        created += 1;
      }
    }
  }

  if (asset.domain) {
    const resolves = await prisma.asset.findMany({
      where: {
        orgId: asset.orgId,
        domain: asset.domain,
        id: { not: asset.id },
      },
      take: 50,
    });

    for (const other of resolves) {
      await upsertRelation(asset.id, other.id, "resolves_to", 2);
      created += 1;
    }
  }

  const certSubject = asset.sslCert?.subject || asset.sslCert?.commonName;
  if (certSubject) {
    const orgAssets = await prisma.asset.findMany({
      where: {
        orgId: asset.orgId,
        id: { not: asset.id },
      },
      take: 200,
    });

    for (const other of orgAssets) {
      const otherSubject = other.sslCert?.subject || other.sslCert?.commonName;
      if (otherSubject && otherSubject === certSubject) {
        await upsertRelation(asset.id, other.id, "same_cert", 2);
        created += 1;
      }
    }
  }

  return { assetId, relationsCreated: created };
};

export const getAssetRelations = async (user, assetId) => {
  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset) throw new AppError(40401, "资产不存在", 404);
  await assertOrgAccess(user, asset.orgId);

  const [outgoing, incoming] = await Promise.all([
    prisma.assetRelation.findMany({
      where: { sourceAssetId: assetId },
      include: {
        targetAsset: {
          select: {
            id: true,
            identifier: true,
            domain: true,
            ip: true,
            port: true,
            type: true,
            status: true,
          },
        },
      },
    }),
    prisma.assetRelation.findMany({
      where: { targetAssetId: assetId },
      include: {
        sourceAsset: {
          select: {
            id: true,
            identifier: true,
            domain: true,
            ip: true,
            port: true,
            type: true,
            status: true,
          },
        },
      },
    }),
  ]);

  const nodes = new Map();
  const edges = [];

  nodes.set(asset.id, {
    id: asset.id,
    identifier: asset.identifier,
    domain: asset.domain,
    ip: asset.ip,
    port: asset.port,
    type: asset.type,
    isCenter: true,
  });

  for (const rel of outgoing) {
    const target = rel.targetAsset;
    nodes.set(target.id, { ...target, isCenter: false });
    edges.push({
      id: rel.id,
      source: assetId,
      target: target.id,
      relationType: rel.relationType,
      weight: rel.weight,
      direction: "out",
    });
  }

  for (const rel of incoming) {
    const source = rel.sourceAsset;
    nodes.set(source.id, { ...source, isCenter: false });
    edges.push({
      id: rel.id,
      source: source.id,
      target: assetId,
      relationType: rel.relationType,
      weight: rel.weight,
      direction: "in",
    });
  }

  return {
    centerAssetId: assetId,
    nodes: Array.from(nodes.values()),
    edges,
  };
};

export const buildOrgRelations = async (user, orgId) => {
  await assertOrgAccess(user, orgId);

  const assets = await prisma.asset.findMany({
    where: { orgId },
    select: { id: true },
    take: 500,
  });

  let total = 0;
  for (const asset of assets) {
    const result = await buildAssetRelations(user, asset.id);
    total += result.relationsCreated;
  }

  return { orgId, assetsProcessed: assets.length, relationsCreated: total };
};
