import Joi from "joi";
import * as monitorService from "../services/monitor.service.js";
import { asyncHandler, paginated, success } from "../utils/response.js";

const policySchema = Joi.object({
  orgId: Joi.string().uuid().required(),
  name: Joi.string().max(128).required(),
  intervalHours: Joi.number().integer().min(1).max(168),
  enabled: Joi.boolean(),
  scope: Joi.object(),
});

export const listPolicies = asyncHandler(async (req, res) => {
  const data = await monitorService.listPolicies(req.user, req.query);
  return success(res, data);
});

export const createPolicy = asyncHandler(async (req, res) => {
  const { error, value } = policySchema.validate(req.body);
  if (error) return res.status(400).json({ code: 40001, message: error.message, data: null });
  const policy = await monitorService.createPolicy(req.user, value);
  return success(res, policy, "创建成功");
});

export const updatePolicy = asyncHandler(async (req, res) => {
  const { error, value } = policySchema.fork(["orgId", "name"], (s) => s.optional()).validate(req.body);
  if (error) return res.status(400).json({ code: 40001, message: error.message, data: null });
  const policy = await monitorService.updatePolicy(req.user, req.params.id, value);
  return success(res, policy, "更新成功");
});

export const removePolicy = asyncHandler(async (req, res) => {
  await monitorService.deletePolicy(req.user, req.params.id);
  return success(res, null, "删除成功");
});

export const runNow = asyncHandler(async (req, res) => {
  const result = await monitorService.runPolicyNow(req.user, req.params.id);
  return success(res, result);
});

export const listChanges = asyncHandler(async (req, res) => {
  const result = await monitorService.listAssetChanges(req.user, req.query);
  return paginated(res, result.items, {
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
  });
});

export const syntaxHelp = asyncHandler(async (_req, res) => {
  const { FOFA_SYNTAX_HELP } = await import("../utils/fofaParser.js");
  return success(res, FOFA_SYNTAX_HELP);
});
