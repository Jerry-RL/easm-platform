import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildAdjacency, findPathsBfs, scorePath } from "../src/utils/graphPath.js";

describe("Graph path utils", () => {
  it("should find path between entry and target", () => {
    const edges = [
      { id: "1", source: "A", target: "B", relationType: "same_ip", weight: 2 },
      { id: "2", source: "B", target: "C", relationType: "c_segment", weight: 1 },
    ];
    const adj = buildAdjacency(edges);
    const paths = findPathsBfs({
      adjacency: adj,
      entryIds: ["A"],
      targetIds: ["C"],
      maxDepth: 4,
    });

    assert.equal(paths.length, 1);
    assert.deepEqual(paths[0].nodes, ["A", "B", "C"]);
  });

  it("should respect maxDepth", () => {
    const edges = [
      { id: "1", source: "A", target: "B", relationType: "same_ip", weight: 1 },
      { id: "2", source: "B", target: "C", relationType: "same_ip", weight: 1 },
      { id: "3", source: "C", target: "D", relationType: "same_ip", weight: 1 },
    ];
    const adj = buildAdjacency(edges);
    const paths = findPathsBfs({
      adjacency: adj,
      entryIds: ["A"],
      targetIds: ["D"],
      maxDepth: 2,
    });

    assert.equal(paths.length, 0);
  });

  it("should score path from node scores", () => {
    assert.equal(scorePath([80, 60, 40]), 60);
    assert.equal(scorePath([]), 0);
  });
});
