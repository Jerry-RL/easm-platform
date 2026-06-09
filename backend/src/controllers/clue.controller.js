import Joi from "joi";
import * as clueService from "../services/clue.service.js";
import { CLUE_TYPES } from "../services/clue.service.js";
import { asyncHandler, paginated, success } from "../utils/response.js";

const createSchema = Joi.object({
  orgId: Joi.string().uuid().required(),
  type: Joi.string().valid(...CLUE_TYPES).required(),
  value: Joi.string().max(512).required(),
  description: Joi.string().allow("", null),
  authorized: Joi.boolean().valid(true).required(),
  authorizedAt: Joi.date().iso(),
});

const updateSchema = Joi.object({
  description: Joi.string().allow("", null),
  authorized: Joi.boolean(),
  authorizedAt: Joi.date().iso(),
  status: Joi.string().valid("active", "disabled"),
});

export const list = asyncHandler(async (req, res) => {
  const result = await clueService.listClues(req.user, req.query);
  return paginated(res, result.items, {
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
  });
});

export const create = asyncHandler(async (req, res) => {
  const { error, value } = createSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ code: 40001, message: error.message, data: null });
  }
  const clue = await clueService.createClue(req.user, value);
  return success(res, clue, "创建成功");
});

export const update = asyncHandler(async (req, res) => {
  const { error, value } = updateSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ code: 40001, message: error.message, data: null });
  }
  const clue = await clueService.updateClue(req.user, req.params.id, value);
  return success(res, clue, "更新成功");
});

export const remove = asyncHandler(async (req, res) => {
  await clueService.deleteClue(req.user, req.params.id);
  return success(res, null, "删除成功");
});

export const getTypes = asyncHandler(async (_req, res) => {
  return success(res, CLUE_TYPES);
});
