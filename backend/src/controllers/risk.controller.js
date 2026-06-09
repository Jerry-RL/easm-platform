import * as riskService from "../services/risk.service.js";
import { asyncHandler, paginated, success } from "../utils/response.js";

export const list = asyncHandler(async (req, res) => {
  const result = await riskService.listRisks(req.user, req.query);
  return paginated(res, result.items, {
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
  });
});

export const getById = asyncHandler(async (req, res) => {
  const risk = await riskService.getRisk(req.user, req.params.id);
  return success(res, risk);
});

export const update = asyncHandler(async (req, res) => {
  const risk = await riskService.updateRisk(req.user, req.params.id, req.body);
  return success(res, risk, "更新成功");
});

export const recalculate = asyncHandler(async (req, res) => {
  const orgId = req.body.orgId || req.user.orgId;
  const result = await riskService.recalculateOrgRisks(req.user, orgId);
  return success(res, result, "风险重算已触发");
});

export const stats = asyncHandler(async (req, res) => {
  const result = await riskService.getRiskStats(req.user, req.query);
  return success(res, result);
});
