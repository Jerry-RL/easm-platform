/**
 * 图路径搜索 — 用于攻击路径计算（纯函数，便于单测）
 */

export const buildAdjacency = (edges) => {
  const adj = new Map();
  const addEdge = (from, to, meta) => {
    if (!adj.has(from)) adj.set(from, []);
    adj.get(from).push({ to, ...meta });
  };

  for (const edge of edges) {
    addEdge(edge.source, edge.target, {
      relationType: edge.relationType,
      weight: edge.weight || 1,
      id: edge.id,
    });
    addEdge(edge.target, edge.source, {
      relationType: edge.relationType,
      weight: edge.weight || 1,
      id: edge.id,
      reverse: true,
    });
  }

  return adj;
};

export const findPathsBfs = ({
  adjacency,
  entryIds,
  targetIds,
  maxDepth = 4,
  maxPaths = 20,
}) => {
  const targets = new Set(targetIds);
  const paths = [];

  for (const entryId of entryIds) {
    const queue = [{ nodeId: entryId, path: [entryId], edges: [], depth: 0 }];
    const visitedAtDepth = new Map();

    while (queue.length > 0 && paths.length < maxPaths) {
      const current = queue.shift();
      const { nodeId, path, edges, depth } = current;

      if (depth > 0 && targets.has(nodeId)) {
        paths.push({ entryId, targetId: nodeId, nodes: [...path], edges: [...edges] });
        continue;
      }

      if (depth >= maxDepth) continue;

      const visitKey = `${nodeId}:${depth}`;
      if (visitedAtDepth.has(visitKey)) continue;
      visitedAtDepth.set(visitKey, true);

      const neighbors = adjacency.get(nodeId) || [];
      for (const neighbor of neighbors) {
        if (path.includes(neighbor.to)) continue;

        queue.push({
          nodeId: neighbor.to,
          path: [...path, neighbor.to],
          edges: [
            ...edges,
            {
              source: nodeId,
              target: neighbor.to,
              relationType: neighbor.relationType,
              weight: neighbor.weight,
            },
          ],
          depth: depth + 1,
        });
      }
    }
  }

  return paths.slice(0, maxPaths);
};

export const scorePath = (nodeScores) => {
  if (!nodeScores.length) return 0;
  const sum = nodeScores.reduce((acc, s) => acc + (s || 0), 0);
  return Math.min(Math.round((sum / nodeScores.length) * 100) / 100, 100);
};
