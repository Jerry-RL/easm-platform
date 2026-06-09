import { enumerateSubdomains } from "../modules/subdomain.js";
import { scanPorts, isAlive, resolveHostIp } from "../modules/portscan.js";
import { fingerprint } from "../modules/fingerprint.js";
import { saveRawResult } from "../lib/mongo.js";
import { updateTaskProgress } from "../lib/taskStore.js";

export const runScanPipeline = async ({ taskId, orgId, clues = [] }) => {
  const stats = {
    assetsDiscovered: 0,
    assetsNew: 0,
    assetsUpdated: 0,
    targetsScanned: 0,
  };

  const discoveredAssets = [];

  for (const clue of clues) {
    if (clue.type !== "domain") {
      console.log(`[pipeline] Skipping non-domain clue: ${clue.type}`);
      continue;
    }

    const domain = clue.value;
    console.log(`[pipeline] Processing clue: ${domain}`);

    await updateTaskProgress(taskId, "subdomain", 15);

    const subdomains = await enumerateSubdomains(domain);
    await saveRawResult({
      taskId,
      clueId: clue.id,
      step: "subdomain",
      target: domain,
      results: subdomains,
    });

    await updateTaskProgress(taskId, "portscan", 40);

    for (const sub of subdomains) {
      const host = sub.subdomain;
      stats.targetsScanned += 1;

      const alive = await isAlive(host);
      if (!alive) {
        console.log(`[pipeline] ${host} not alive, skipping`);
        continue;
      }

      const ip = await resolveHostIp(host);
      const ports = await scanPorts(host);

      await saveRawResult({
        taskId,
        clueId: clue.id,
        step: "portscan",
        target: host,
        results: ports,
      });

      await updateTaskProgress(taskId, "fingerprint", 70);

      for (const port of ports) {
        const fp = await fingerprint(host, port);
        const asset = {
          type: port === 443 || port === 8443 ? "web" : "ip",
          identifier: fp.url || `${host}:${port}`,
          domain: host,
          ip,
          port,
          protocol: fp.protocol || "tcp",
          title: fp.title,
          fingerprint: {
            server: fp.server,
            technologies: fp.technologies || [],
            statusCode: fp.statusCode,
          },
          fingerprintSnapshot: fp,
          sourceClueId: clue.id,
          sourceTaskId: taskId,
        };

        discoveredAssets.push(asset);
        stats.assetsDiscovered += 1;
      }
    }
  }

  return { stats, assets: discoveredAssets, orgId };
};
