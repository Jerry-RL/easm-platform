import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseNvdCveItem, parseNvdResponse } from "../src/lib/nvdClient.js";

const SAMPLE_NVD_ITEM = {
  cve: {
    id: "CVE-2024-38475",
    published: "2024-07-01T00:00:00.000",
    descriptions: [
      { lang: "en", value: "Apache HTTP Server vulnerability in mod_rewrite" },
    ],
    metrics: {
      cvssMetricV31: [
        {
          cvssData: { baseScore: 9.1, baseSeverity: "CRITICAL" },
        },
      ],
    },
    configurations: [
      {
        nodes: [
          {
            cpeMatch: [
              {
                vulnerable: true,
                criteria: "cpe:2.3:a:apache:http_server:*:*:*:*:*:*:*:*",
              },
            ],
          },
        ],
      },
    ],
    references: [{ url: "https://nvd.nist.gov/vuln/detail/CVE-2024-38475" }],
  },
};

describe("NVD parser", () => {
  it("should parse CVE item from NVD 2.0 format", () => {
    const parsed = parseNvdCveItem(SAMPLE_NVD_ITEM);
    assert.equal(parsed.cveId, "CVE-2024-38475");
    assert.equal(parsed.cvssScore, 9.1);
    assert.equal(parsed.severity, "critical");
    assert.ok(parsed.affectedProducts.length > 0);
    assert.equal(parsed.affectedProducts[0].vendor, "apache");
  });

  it("should parse full NVD response", () => {
    const result = parseNvdResponse({ vulnerabilities: [SAMPLE_NVD_ITEM] });
    assert.equal(result.length, 1);
    assert.equal(result[0].cveId, "CVE-2024-38475");
  });

  it("should return null for invalid item", () => {
    assert.equal(parseNvdCveItem({}), null);
  });
});
