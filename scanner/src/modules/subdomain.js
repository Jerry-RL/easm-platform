/**
 * 子域名枚举模块（MVP 骨架）
 * Phase MVP1 将实现证书透明度、DNS 等发现方式
 */
export const enumerateSubdomains = async (domain) => {
  console.log(`[subdomain] Enumerating subdomains for: ${domain}`);

  // MVP 骨架：返回主域及常见子域占位
  const commonSubs = ["www", "api", "mail", "dev", "test", "admin"];
  const results = commonSubs.map((sub) => ({
    subdomain: `${sub}.${domain}`,
    source: "skeleton",
    records: [],
  }));

  results.unshift({
    subdomain: domain,
    source: "primary",
    records: [],
  });

  return results;
};
