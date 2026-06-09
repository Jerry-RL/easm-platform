import * as alertService from "../services/alert.service.js";
import * as ticketService from "../services/ticket.service.js";
import { asyncHandler, paginated, success } from "../utils/response.js";

export const list = asyncHandler(async (req, res) => {
  const result = await alertService.listAlerts(req.user, req.query);
  return paginated(res, result.items, {
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
  });
});

export const getById = asyncHandler(async (req, res) => {
  const alert = await alertService.getAlert(req.user, req.params.id);
  return success(res, alert);
});

export const update = asyncHandler(async (req, res) => {
  const alert = await alertService.updateAlert(req.user, req.params.id, req.body);
  return success(res, alert);
});

export const falsePositive = asyncHandler(async (req, res) => {
  const alert = await alertService.markFalsePositive(
    req.user,
    req.params.id,
    req.body.reason,
  );
  return success(res, alert);
});

export const listRules = asyncHandler(async (req, res) => {
  const rules = await alertService.listAlertRules(req.user, req.query);
  return success(res, rules);
});

export const createRule = asyncHandler(async (req, res) => {
  const rule = await alertService.createAlertRule(req.user, req.body);
  return success(res, rule, "创建成功");
});

export const updateRule = asyncHandler(async (req, res) => {
  const rule = await alertService.updateAlertRule(req.user, req.params.id, req.body);
  return success(res, rule, "更新成功");
});

export const removeRule = asyncHandler(async (req, res) => {
  await alertService.deleteAlertRule(req.user, req.params.id);
  return success(res, null, "删除成功");
});

export const stats = asyncHandler(async (req, res) => {
  const result = await alertService.listAlerts(req.user, { ...req.query, pageSize: 1 });
  const openResult = await alertService.listAlerts(req.user, { status: "open", pageSize: 1 });
  return success(res, {
    total: result.total,
    open: openResult.total,
  });
});

export const createTicket = asyncHandler(async (req, res) => {
  const ticket = await ticketService.createTicketFromAlert(req.user, req.params.id);
  return success(res, ticket, "工单创建成功");
});
