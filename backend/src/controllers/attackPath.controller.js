import * as attackPathService from "../services/attackPath.service.js";
import { asyncHandler, paginated, success } from "../utils/response.js";

export const list = asyncHandler(async (req, res) => {
  const result = await attackPathService.listAttackPaths(req.user, req.query);
  return paginated(res, result.items, {
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
  });
});

export const getById = asyncHandler(async (req, res) => {
  const path = await attackPathService.getAttackPath(req.user, req.params.id);
  return success(res, path);
});

export const calculate = asyncHandler(async (req, res) => {
  const orgId = req.body.orgId || req.user.orgId;
  const result = await attackPathService.calculateAttackPaths(req.user, orgId);
  return success(res, result, "攻击路径计算完成");
});
