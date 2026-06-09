import prisma from "../lib/prisma.js";
import { AppError } from "../utils/response.js";
import { assertOrgAccess, buildOrgFilter } from "../utils/orgScope.js";

export const listChannels = async (user, query) => {
  const orgFilter = await buildOrgFilter(user, query.orgId);

  return prisma.notificationChannel.findMany({
    where: orgFilter,
    orderBy: { createdAt: "desc" },
  });
};

export const createChannel = async (user, payload) => {
  await assertOrgAccess(user, payload.orgId);

  return prisma.notificationChannel.create({
    data: {
      orgId: payload.orgId,
      type: payload.type,
      name: payload.name,
      config: payload.config || {},
      enabled: payload.enabled !== false,
    },
  });
};

export const updateChannel = async (user, id, payload) => {
  const channel = await prisma.notificationChannel.findUnique({ where: { id } });
  if (!channel) throw new AppError(40401, "通知渠道不存在", 404);

  await assertOrgAccess(user, channel.orgId);

  return prisma.notificationChannel.update({
    where: { id },
    data: {
      name: payload.name,
      config: payload.config,
      enabled: payload.enabled,
    },
  });
};

export const deleteChannel = async (user, id) => {
  const channel = await prisma.notificationChannel.findUnique({ where: { id } });
  if (!channel) throw new AppError(40401, "通知渠道不存在", 404);

  await assertOrgAccess(user, channel.orgId);
  await prisma.notificationChannel.delete({ where: { id } });
};

export const testChannel = async (user, id) => {
  const channel = await prisma.notificationChannel.findUnique({ where: { id } });
  if (!channel) throw new AppError(40401, "通知渠道不存在", 404);

  await assertOrgAccess(user, channel.orgId);

  const testAlert = {
    id: "test",
    type: "test",
    severity: "info",
    title: "EASM 通知测试",
    description: "这是一条测试通知消息",
    createdAt: new Date().toISOString(),
  };

  await dispatchNotification(channel, testAlert);
  return { success: true, message: "测试通知已发送" };
};

export const sendAlertNotification = async (orgId, alert) => {
  const channels = await prisma.notificationChannel.findMany({
    where: { orgId, enabled: true },
  });

  for (const channel of channels) {
    try {
      await dispatchNotification(channel, alert);
    } catch (err) {
      console.error(`Notify ${channel.type} failed:`, err.message);
    }
  }
};

const dispatchNotification = async (channel, alert) => {
  if (channel.type === "webhook") {
    const url = channel.config?.url;
    if (!url) throw new Error("Webhook URL 未配置");

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "alert.created",
        timestamp: new Date().toISOString(),
        data: {
          alertId: alert.id,
          type: alert.type,
          severity: alert.severity,
          title: alert.title,
          description: alert.description,
          assetIdentifier: alert.asset?.identifier,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Webhook 返回 ${response.status}`);
    }
    return;
  }

  if (channel.type === "email") {
    const recipients = channel.config?.recipients || [];
    if (!recipients.length) throw new Error("邮件收件人未配置");

    console.log(`[email] To: ${recipients.join(", ")} | ${alert.title}`);
    // MVP2: 日志模拟，生产环境接入 nodemailer
    return;
  }

  if (channel.type === "dingtalk" || channel.type === "feishu") {
    const url = channel.config?.webhookUrl;
    if (!url) throw new Error("机器人 Webhook 未配置");

    const text = `[EASM告警] ${alert.severity?.toUpperCase()} | ${alert.title}\n${alert.description || ""}`;

    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        channel.type === "dingtalk"
          ? { msgtype: "text", text: { content: text } }
          : { msg_type: "text", content: { text } },
      ),
    });
  }
};
