import { matchFingerprints } from "../fingerprints/engine.js";

/**
 * HTTP 指纹识别 — 规则引擎 + Header/Body 采集
 */
export const fingerprint = async (host, port) => {
  const protocol = port === 443 || port === 8443 ? "https" : "http";
  const url = `${protocol}://${host}:${port}`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const response = await fetch(url, {
      method: "GET",
      signal: controller.signal,
      redirect: "follow",
      headers: { "User-Agent": "EASM-Scanner/0.2" },
    });

    clearTimeout(timeout);

    const headers = {};
    response.headers.forEach((val, key) => {
      headers[key.toLowerCase()] = val;
    });

    const server = headers.server || "";
    let body = "";
    const contentType = headers["content-type"] || "";

    if (contentType.includes("text/html") || contentType.includes("text/plain")) {
      body = await response.text();
    }

    const titleMatch = body.match(/<title[^>]*>([^<]*)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim().slice(0, 512) : null;

    const techMatches = matchFingerprints({ headers, body, title });
    const technologies = [...new Set(techMatches.map((t) => t.name))];

    return {
      url,
      protocol,
      port,
      statusCode: response.status,
      server,
      title,
      technologies,
      fingerprintDetails: techMatches,
    };
  } catch (error) {
    return {
      url,
      protocol,
      port,
      error: error.message,
      technologies: [],
    };
  }
};
