import Joi from "joi";
import * as scanTaskService from "../services/scanTask.service.js";
import { asyncHandler, paginated, success } from "../utils/response.js";

const createSchema = Joi.object({
  orgId: Joi.string().uuid().required(),
  name: Joi.string().max(128).required(),
  clueIds: Joi.array().items(Joi.string().uuid()).min(1).required(),
  scanTypes: Joi.array()
    .items(Joi.string().valid("subdomain", "portscan", "fingerprint"))
    .default(["subdomain", "portscan", "fingerprint"]),
  options: Joi.object().default({}),
  schedule: Joi.object({
    type: Joi.string().valid("once", "cron").default("once"),
    cron: Joi.string().allow(null),
  }).default({ type: "once" }),
});

export const list = asyncHandler(async (req, res) => {
  const result = await scanTaskService.listScanTasks(req.user, req.query);
  return paginated(res, result.items, {
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
  });
});

export const getById = asyncHandler(async (req, res) => {
  const task = await scanTaskService.getScanTask(req.user, req.params.id);
  return success(res, task);
});

export const create = asyncHandler(async (req, res) => {
  const { error, value } = createSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ code: 40001, message: error.message, data: null });
  }
  const task = await scanTaskService.createScanTask(req.user, value);
  return success(res, task, "任务已创建并入队");
});

export const cancel = asyncHandler(async (req, res) => {
  const task = await scanTaskService.cancelScanTask(req.user, req.params.id);
  return success(res, task, "任务已取消");
});

export const retry = asyncHandler(async (req, res) => {
  const task = await scanTaskService.retryScanTask(req.user, req.params.id);
  return success(res, task, "任务已重新入队");
});
