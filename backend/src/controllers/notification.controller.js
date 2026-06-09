import Joi from "joi";
import * as notificationService from "../services/notification.service.js";
import { asyncHandler, success } from "../utils/response.js";

const channelSchema = Joi.object({
  orgId: Joi.string().uuid().required(),
  type: Joi.string().valid("webhook", "email", "dingtalk", "feishu").required(),
  name: Joi.string().max(128).required(),
  config: Joi.object().required(),
  enabled: Joi.boolean(),
});

export const list = asyncHandler(async (req, res) => {
  const channels = await notificationService.listChannels(req.user, req.query);
  return success(res, channels);
});

export const create = asyncHandler(async (req, res) => {
  const { error, value } = channelSchema.validate(req.body);
  if (error) return res.status(400).json({ code: 40001, message: error.message, data: null });
  const channel = await notificationService.createChannel(req.user, value);
  return success(res, channel, "创建成功");
});

export const update = asyncHandler(async (req, res) => {
  const channel = await notificationService.updateChannel(req.user, req.params.id, req.body);
  return success(res, channel, "更新成功");
});

export const remove = asyncHandler(async (req, res) => {
  await notificationService.deleteChannel(req.user, req.params.id);
  return success(res, null, "删除成功");
});

export const test = asyncHandler(async (req, res) => {
  const result = await notificationService.testChannel(req.user, req.params.id);
  return success(res, result);
});
