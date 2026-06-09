import Joi from "joi";
import * as assetService from "../services/asset.service.js";
import * as assetRelationService from "../services/assetRelation.service.js";
import { asyncHandler, paginated, success } from "../utils/response.js";

const updateSchema = Joi.object({
  status: Joi.string().valid("discovered", "pending_confirm", "confirmed", "ignored", "offline"),
  category: Joi.string().valid("known", "shadow", "unmanaged", "invalid"),
  importance: Joi.string().valid("critical", "high", "medium", "low"),
  ownerId: Joi.string().uuid().allow(null),
  businessSystem: Joi.string().max(128).allow("", null),
});

const claimSchema = Joi.object({
  businessSystem: Joi.string().max(128).required(),
  purpose: Joi.string().allow("", null),
  ownerId: Joi.string().uuid(),
});

const exportSchema = Joi.object({
  filters: Joi.object({
    orgId: Joi.string().uuid(),
    status: Joi.string(),
    type: Joi.string(),
  }).default({}),
  format: Joi.string().valid("csv").default("csv"),
  fields: Joi.array().items(Joi.string()),
});

export const list = asyncHandler(async (req, res) => {
  const result = await assetService.listAssets(req.user, req.query);
  return paginated(res, result.items, {
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
  });
});

export const getById = asyncHandler(async (req, res) => {
  const asset = await assetService.getAsset(req.user, req.params.id);
  return success(res, asset);
});

export const update = asyncHandler(async (req, res) => {
  const { error, value } = updateSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ code: 40001, message: error.message, data: null });
  }
  const asset = await assetService.updateAsset(req.user, req.params.id, value);
  return success(res, asset, "更新成功");
});

export const claim = asyncHandler(async (req, res) => {
  const { error, value } = claimSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ code: 40001, message: error.message, data: null });
  }
  const asset = await assetService.claimAsset(req.user, req.params.id, value);
  return success(res, asset, "认领成功");
});

export const ignore = asyncHandler(async (req, res) => {
  const asset = await assetService.ignoreAsset(req.user, req.params.id);
  return success(res, asset, "已忽略");
});

export const exportAssets = asyncHandler(async (req, res) => {
  const { error, value } = exportSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ code: 40001, message: error.message, data: null });
  }
  const result = await assetService.exportAssets(req.user, value);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${result.filename}"`);
  return res.send("\uFEFF" + result.content);
});

export const getRelations = asyncHandler(async (req, res) => {
  const graph = await assetRelationService.getAssetRelations(req.user, req.params.id);
  return success(res, graph);
});

export const buildRelations = asyncHandler(async (req, res) => {
  const result = await assetRelationService.buildAssetRelations(req.user, req.params.id);
  return success(res, result, "关联拓线完成");
});
