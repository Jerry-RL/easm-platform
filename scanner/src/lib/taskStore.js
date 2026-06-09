import prisma from "./prisma.js";
import { createAlertFromChange, recordChangeAndAlert } from "./alerts.js";
import { saveFingerprintSnapshot } from "./mongo.js";

const diffField = (oldVal, newVal) => JSON.stringify(oldVal) !== JSON.stringify(newVal);

export const upsertDiscoveredAssets = async (orgId, taskId, assets, detectedBy = "scan") => {
  let assetsNew = 0;
  let assetsUpdated = 0;

  for (const item of assets) {
    const existing = await prisma.asset.findUnique({
      where: { orgId_identifier: { orgId, identifier: item.identifier } },
    });

    if (existing) {
      const updates = { lastSeenAt: new Date(), sourceTaskId: taskId };
      if (item.title) updates.title = item.title;
      if (item.fingerprint) updates.fingerprint = item.fingerprint;

      await prisma.asset.update({ where: { id: existing.id }, data: updates });

      if (diffField(existing.title, item.title) && item.title) {
        await recordChangeAndAlert({
          orgId,
          assetId: existing.id,
          assetIdentifier: existing.identifier,
          changeType: "title_change",
          fieldName: "title",
          oldValue: existing.title,
          newValue: item.title,
          detectedBy,
          taskId,
        });
      }

      if (diffField(existing.fingerprint, item.fingerprint) && item.fingerprint) {
        await recordChangeAndAlert({
          orgId,
          assetId: existing.id,
          assetIdentifier: existing.identifier,
          changeType: "fingerprint_change",
          fieldName: "fingerprint",
          oldValue: existing.fingerprint,
          newValue: item.fingerprint,
          detectedBy,
          taskId,
        });
      }

      if (item.fingerprintSnapshot) {
        await saveFingerprintSnapshot(existing.id, taskId, item.fingerprintSnapshot);
      }

      assetsUpdated += 1;
    } else {
      const created = await prisma.asset.create({
        data: {
          orgId,
          type: item.type,
          identifier: item.identifier,
          domain: item.domain,
          ip: item.ip,
          port: item.port,
          protocol: item.protocol,
          title: item.title,
          fingerprint: item.fingerprint ?? {},
          status: "pending_confirm",
          category: "shadow",
          sourceClueId: item.sourceClueId,
          sourceTaskId: taskId,
        },
      });

      await createAlertFromChange({
        orgId,
        assetId: created.id,
        type: "new_asset",
        title: `发现新资产: ${item.identifier}`,
        description: `测绘发现新暴露资产 ${item.identifier}`,
        detail: { identifier: item.identifier, domain: item.domain },
      });

      assetsNew += 1;
    }
  }

  return { assetsNew, assetsUpdated };
};
