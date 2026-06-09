import prisma from "./prisma.js";

const SEVERITY_MAP = {
  new_asset: "medium",
  port_change: "high",
  fingerprint_change: "medium",
  title_change: "low",
  re_exposed: "high",
};

const TYPE_LABELS = {
  new_asset: "发现新资产",
  port_change: "端口变化",
  fingerprint_change: "指纹变化",
  title_change: "Title 变化",
  re_exposed: "资产重新暴露",
};

export const createAlertFromChange = async ({
  orgId,
  assetId,
  type,
  title,
  description,
  detail,
}) => {
  const oneHourAgo = new Date(Date.now() - 3600 * 1000);
  const existing = await prisma.alert.findFirst({
    where: {
      orgId,
      assetId,
      type,
      status: "open",
      createdAt: { gte: oneHourAgo },
    },
  });

  if (existing) return existing;

  const rules = await prisma.alertRule.findMany({
    where: { orgId, enabled: true },
  });

  const allowedTypes = rules.length
    ? [...new Set(rules.flatMap((r) => r.conditions?.types || Object.keys(TYPE_LABELS)))]
    : Object.keys(TYPE_LABELS);

  if (!allowedTypes.includes(type)) return null;

  const matchingRule = rules.find((r) =>
    (r.conditions?.types || Object.keys(TYPE_LABELS)).includes(type),
  );

  const alert = await prisma.alert.create({
    data: {
      orgId,
      assetId,
      type,
      severity: matchingRule?.severity || SEVERITY_MAP[type] || "medium",
      status: "open",
      title: title || TYPE_LABELS[type] || type,
      description,
      detail: detail || {},
      ruleId: matchingRule?.id,
    },
  });

  await dispatchNotifications(orgId, alert);
  return alert;
};

const dispatchNotifications = async (orgId, alert) => {
  const channels = await prisma.notificationChannel.findMany({
    where: { orgId, enabled: true },
  });

  for (const channel of channels) {
    try {
      if (channel.type === "webhook" && channel.config?.url) {
        await fetch(channel.config.url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "alert.created",
            data: { alertId: alert.id, type: alert.type, title: alert.title, severity: alert.severity },
          }),
        });
      }
      if ((channel.type === "dingtalk" || channel.type === "feishu") && channel.config?.webhookUrl) {
        const text = `[EASM] ${alert.severity} | ${alert.title}`;
        await fetch(channel.config.webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ msgtype: "text", text: { content: text } }),
        });
      }
    } catch (err) {
      console.error(`[notify] ${channel.type} failed:`, err.message);
    }
  }
};

export const recordChangeAndAlert = async ({
  orgId,
  assetId,
  assetIdentifier,
  changeType,
  fieldName,
  oldValue,
  newValue,
  detectedBy,
  taskId,
}) => {
  await prisma.assetChange.create({
    data: {
      assetId,
      changeType,
      fieldName,
      oldValue,
      newValue,
      detectedBy,
      taskId,
    },
  });

  await createAlertFromChange({
    orgId,
    assetId,
    type: changeType,
    title: `${TYPE_LABELS[changeType] || changeType}: ${assetIdentifier}`,
    description: `${fieldName} 从 ${JSON.stringify(oldValue)?.slice(0, 100)} 变为 ${JSON.stringify(newValue)?.slice(0, 100)}`,
    detail: { fieldName, oldValue, newValue },
  });
};
