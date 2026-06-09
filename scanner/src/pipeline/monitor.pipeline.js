import { fingerprint } from "../modules/fingerprint.js";
import { upsertDiscoveredAssets } from "../lib/taskStore.js";

/**
 * 增量监测：对已有资产重新探测指纹
 */
export const runMonitorPipeline = async ({ orgId, policyId, assets = [] }) => {
  const stats = { assetsChecked: 0, changesDetected: 0 };
  const discoveredAssets = [];

  for (const asset of assets) {
    stats.assetsChecked += 1;

    const host = asset.domain || asset.ip;
    const port = asset.port || 443;

    if (!host) continue;

    const fp = await fingerprint(host, port);

    discoveredAssets.push({
      type: asset.type || "web",
      identifier: asset.identifier,
      domain: asset.domain,
      ip: asset.ip,
      port: asset.port,
      protocol: fp.protocol,
      title: fp.title,
      fingerprint: {
        server: fp.server,
        technologies: fp.technologies || [],
        statusCode: fp.statusCode,
      },
      fingerprintSnapshot: fp,
    });
  }

  const upsertStats = await upsertDiscoveredAssets(
    orgId,
    `monitor-${policyId}`,
    discoveredAssets,
    "monitor",
  );

  return {
    stats: {
      ...stats,
      assetsUpdated: upsertStats.assetsUpdated,
      assetsNew: upsertStats.assetsNew,
    },
    assets: discoveredAssets,
  };
};
