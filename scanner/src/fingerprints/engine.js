import { FINGERPRINT_RULES } from "./rules.js";

const matchPattern = (text, pattern) => {
  if (!text) return false;
  try {
    const regex = new RegExp(pattern, "i");
    return regex.test(text);
  } catch {
    return text.toLowerCase().includes(pattern.toLowerCase());
  }
};

export const matchFingerprints = ({ headers = {}, body = "", title = "" }) => {
  const matched = [];
  const headerStr = JSON.stringify(headers).toLowerCase();
  const bodySample = (body || "").slice(0, 50000);
  const searchText = `${headerStr}\n${bodySample}\n${title || ""}`;

  for (const rule of FINGERPRINT_RULES) {
    for (const m of rule.matches) {
      let hit = false;

      if (m.type === "header" && m.key) {
        const val = headers[m.key] || headers[m.key.toLowerCase()] || "";
        hit = matchPattern(String(val), m.pattern);
      } else if (m.type === "body") {
        hit = matchPattern(searchText, m.pattern);
      } else if (m.type === "title") {
        hit = matchPattern(title, m.pattern);
      }

      if (hit) {
        matched.push({ name: rule.name, category: rule.category });
        break;
      }
    }
  }

  return matched;
};

export const getRuleCount = () => FINGERPRINT_RULES.length;
