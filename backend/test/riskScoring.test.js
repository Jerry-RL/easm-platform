import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calculateRiskScore, severityFromScore } from "../src/utils/riskScoring.js";

describe("Risk scoring", () => {
  it("should calculate score based on importance and cvss", () => {
    const asset = { importance: "high", port: 443, protocol: "https", category: "known", sslCert: {} };
    const vuln = { cvssScore: 9.8, severity: "critical" };
    const score = calculateRiskScore(asset, vuln);
    assert.ok(score >= 50);
    assert.ok(score <= 100);
  });

  it("should add points for sensitive ports", () => {
    const asset = { importance: "medium", port: 22, protocol: "tcp", category: "known", sslCert: {} };
    const vuln = { severity: "medium" };
    const withPort = calculateRiskScore(asset, vuln);
    const withoutPort = calculateRiskScore({ ...asset, port: 443 }, vuln);
    assert.ok(withPort > withoutPort);
  });

  it("should map score to severity", () => {
    assert.equal(severityFromScore(85), "critical");
    assert.equal(severityFromScore(65), "high");
    assert.equal(severityFromScore(45), "medium");
    assert.equal(severityFromScore(20), "low");
  });
});
