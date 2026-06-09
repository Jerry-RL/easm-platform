/**
 * 简化 FOFA 语法解析器
 * 支持: domain="x" && port="443" && app="nginx" && title="x" && ip="x"
 */
const FIELD_MAP = {
  domain: "domain",
  port: "port",
  app: "fingerprint",
  title: "title",
  ip: "ip",
  protocol: "protocol",
  type: "type",
  status: "status",
};

const parseCondition = (cond) => {
  const match = cond.trim().match(/^(\w+)="([^"]*)"$/);
  if (!match) return null;

  const [, field, value] = match;
  const dbField = FIELD_MAP[field];
  if (!dbField) return null;

  if (field === "port") {
    const port = parseInt(value, 10);
    if (Number.isNaN(port)) return null;
    return { port };
  }

  if (field === "app") {
    return {
      fingerprint: {
        path: ["technologies"],
        array_contains: value,
      },
    };
  }

  if (["domain", "title", "protocol", "type", "status"].includes(field)) {
    return { [dbField]: { contains: value, mode: "insensitive" } };
  }

  if (field === "ip") {
    return { ip: { contains: value } };
  }

  return null;
};

export const parseFofaQuery = (query) => {
  if (!query || typeof query !== "string") {
    return {};
  }

  const parts = query.split("&&").map((p) => p.trim()).filter(Boolean);
  const conditions = [];

  for (const part of parts) {
    const parsed = parseCondition(part);
    if (parsed) {
      if (parsed.fingerprint) {
        conditions.push({
          fingerprint: {
            string_contains: parsed.fingerprint.array_contains,
          },
        });
      } else {
        conditions.push(parsed);
      }
    }
  }

  if (conditions.length === 0) {
    return {};
  }

  if (conditions.length === 1) {
    return conditions[0];
  }

  return { AND: conditions };
};

export const FOFA_SYNTAX_HELP = [
  'domain="example.com"',
  'port="443"',
  'app="nginx"',
  'title="登录"',
  'ip="203.0.113.10"',
  'domain="example.com" && port="443"',
];
