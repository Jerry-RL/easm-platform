import Joi from "joi";
import * as orgService from "../services/organization.service.js";
import { asyncHandler, success } from "../utils/response.js";

const createSchema = Joi.object({
  name: Joi.string().max(128).required(),
  code: Joi.string().max(64).required(),
  parentId: Joi.string().uuid().allow(null),
  contactName: Joi.string().max(64).allow("", null),
  contactEmail: Joi.string().email().allow("", null),
});

const updateSchema = Joi.object({
  name: Joi.string().max(128),
  code: Joi.string().max(64),
  contactName: Joi.string().max(64).allow("", null),
  contactEmail: Joi.string().email().allow("", null),
  status: Joi.string().valid("active", "disabled"),
});

export const list = asyncHandler(async (req, res) => {
  const data = await orgService.listOrganizations(req.user, {
    parentId: req.query.parentId,
  });
  return success(res, data);
});

export const create = asyncHandler(async (req, res) => {
  const { error, value } = createSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ code: 40001, message: error.message, data: null });
  }
  const org = await orgService.createOrganization(req.user, value);
  return success(res, org, "创建成功");
});

export const update = asyncHandler(async (req, res) => {
  const { error, value } = updateSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ code: 40001, message: error.message, data: null });
  }
  const org = await orgService.updateOrganization(req.user, req.params.id, value);
  return success(res, org, "更新成功");
});

export const remove = asyncHandler(async (req, res) => {
  await orgService.deleteOrganization(req.user, req.params.id);
  return success(res, null, "删除成功");
});
