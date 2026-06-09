const IMPORTANCE_POINTS = {
  critical: 30,
  high: 20,
  medium: 10,
  low: 5,
};

const SENSITIVE_PORTS = [22, 3389, 3306, 6379, 5432, 27017, 9200];

export const cvssToPoints = (cvssScore) => {
  const score = Number(cvssScore) || 0;
  if (score >= 9) return 40;
  if (score >= 7) return 30;
  if (score >= 4) return 20;
  if (score > 0) return 10;
  return 0;
};

export const calculateRiskScore = (asset, vulnerability) => {
  let baseScore = IMPORTANCE_POINTS[asset.importance] || 10;

  if (vulnerability?.cvssScore) {
    baseScore += cvssToPoints(vulnerability.cvssScore);
  } else {
    const severityPoints = { critical: 35, high: 25, medium: 15, low: 5 };
    baseScore += severityPoints[vulnerability?.severity] || 10;
  }

  if (asset.port && SENSITIVE_PORTS.includes(asset.port)) {
    baseScore += 15;
  }

  if (asset.protocol === "http" && !asset.sslCert?.subject) {
    baseScore += 10;
  }

  if (asset.category === "shadow") {
    baseScore += 10;
  }

  return Math.min(Math.round(baseScore * 100) / 100, 100);
};

export const severityFromScore = (score) => {
  if (score >= 80) return "critical";
  if (score >= 60) return "high";
  if (score >= 40) return "medium";
  return "low";
};
