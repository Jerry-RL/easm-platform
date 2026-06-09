/**
 * NVD CVE API 2.0 客户端
 * 文档: https://nvd.nist.gov/developers/vulnerabilities
 */

const NVD_BASE = "https://services.nvd.nist.gov/rest/json/cves/2.0";

const DEFAULT_KEYWORDS = ["apache", "nginx", "spring", "log4j", "confluence"];

const parseCpe = (criteria) => {
  // cpe:2.3:a:apache:http_server:2.4.59:*:*:*:*:*:*:*
  const parts = criteria.split(":");
  if (parts.length < 5) return null;
  return {
    vendor: parts[3] || "*",
    product: parts[4] || "*",
    version: parts[5] || "*",
    cpe: criteria,
  };
};

export const parseNvdCveItem = (item) => {
  const cve = item?.cve;
  if (!cve?.id) return null;

  const enDesc = cve.descriptions?.find((d) => d.lang === "en")?.value || "";
  const title = enDesc.slice(0, 512) || cve.id;

  let cvssScore = null;
  let severity = "medium";

  const v31 = cve.metrics?.cvssMetricV31?.[0]?.cvssData;
  const v30 = cve.metrics?.cvssMetricV30?.[0]?.cvssData;
  const v2 = cve.metrics?.cvssMetricV2?.[0]?.cvssData;
  const cvss = v31 || v30 || v2;

  if (cvss) {
    cvssScore = cvss.baseScore ?? null;
    severity = (cvss.baseSeverity || severity).toLowerCase();
  }

  const affectedProducts = [];
  for (const config of cve.configurations || []) {
    for (const node of config.nodes || []) {
      for (const match of node.cpeMatch || []) {
        if (!match.vulnerable) continue;
        const parsed = parseCpe(match.criteria);
        if (parsed) affectedProducts.push(parsed);
      }
    }
  }

  const references = (cve.references || [])
    .slice(0, 10)
    .map((r) => ({ url: r.url, tags: r.tags || [] }));

  return {
    cveId: cve.id,
    title,
    description: enDesc,
    cvssScore,
    severity,
    affectedProducts,
    references,
    publishedAt: cve.published ? new Date(cve.published) : null,
  };
};

export const parseNvdResponse = (json) => {
  const items = json?.vulnerabilities || [];
  return items.map(parseNvdCveItem).filter(Boolean);
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const fetchNvdCves = async ({
  keyword,
  apiKey,
  resultsPerPage = 20,
  startIndex = 0,
} = {}) => {
  const params = new URLSearchParams({
    resultsPerPage: String(resultsPerPage),
    startIndex: String(startIndex),
  });

  if (keyword) {
    params.set("keywordSearch", keyword);
  }

  const headers = { Accept: "application/json" };
  if (apiKey) {
    headers["apiKey"] = apiKey;
  }

  const url = `${NVD_BASE}?${params.toString()}`;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });

  if (!response.ok) {
    throw new Error(`NVD API ${response.status}: ${response.statusText}`);
  }

  const json = await response.json();
  return {
    items: parseNvdResponse(json),
    totalResults: json.totalResults || 0,
    startIndex: json.startIndex || 0,
    resultsPerPage: json.resultsPerPage || resultsPerPage,
  };
};

export const fetchNvdByKeywords = async (options = {}) => {
  const keywords = options.keywords || DEFAULT_KEYWORDS;
  const apiKey = options.apiKey || process.env.NVD_API_KEY;
  const delayMs = apiKey ? 600 : 6000;
  const allItems = new Map();

  for (const keyword of keywords) {
    try {
      const result = await fetchNvdCves({ keyword, apiKey, resultsPerPage: options.limit || 15 });
      for (const item of result.items) {
        allItems.set(item.cveId, item);
      }
    } catch (error) {
      console.warn(`[NVD] keyword "${keyword}" fetch failed:`, error.message);
    }
    await sleep(delayMs);
  }

  return Array.from(allItems.values());
};
