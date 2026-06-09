import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { parsePagination, buildOrderBy } from "../src/utils/pagination.js";

describe("Pagination utils", () => {
  it("should parse default pagination", () => {
    const result = parsePagination({});
    assert.equal(result.page, 1);
    assert.equal(result.pageSize, 20);
    assert.equal(result.skip, 0);
  });

  it("should cap pageSize at 100", () => {
    const result = parsePagination({ pageSize: "500" });
    assert.equal(result.pageSize, 100);
  });

  it("should build orderBy with allowed fields", () => {
    const result = buildOrderBy("createdAt", "asc", ["createdAt", "name"]);
    assert.deepEqual(result, { createdAt: "asc" });
  });

  it("should fallback to first allowed field", () => {
    const result = buildOrderBy("invalid", "desc", ["createdAt", "name"]);
    assert.deepEqual(result, { createdAt: "desc" });
  });
});
