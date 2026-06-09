import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseFofaQuery } from "../src/utils/fofaParser.js";

describe("FOFA parser", () => {
  it("should parse domain condition", () => {
    const result = parseFofaQuery('domain="example.com"');
    assert.deepEqual(result.domain, { contains: "example.com", mode: "insensitive" });
  });

  it("should parse port condition", () => {
    const result = parseFofaQuery('port="443"');
    assert.equal(result.port, 443);
  });

  it("should combine multiple conditions with AND", () => {
    const result = parseFofaQuery('domain="example.com" && port="443"');
    assert.ok(result.AND);
    assert.equal(result.AND.length, 2);
  });

  it("should return empty for invalid query", () => {
    const result = parseFofaQuery("invalid query");
    assert.deepEqual(result, {});
  });
});
