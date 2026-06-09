import * as ticketService from "../services/ticket.service.js";
import { asyncHandler, paginated, success } from "../utils/response.js";

export const list = asyncHandler(async (req, res) => {
  const result = await ticketService.listTickets(req.user, req.query);
  return paginated(res, result.items, {
    page: result.page,
    pageSize: result.pageSize,
    total: result.total,
  });
});

export const getById = asyncHandler(async (req, res) => {
  const ticket = await ticketService.getTicket(req.user, req.params.id);
  return success(res, ticket);
});

export const create = asyncHandler(async (req, res) => {
  const ticket = await ticketService.createTicket(req.user, req.body);
  return success(res, ticket, "工单创建成功");
});

export const update = asyncHandler(async (req, res) => {
  const ticket = await ticketService.updateTicket(req.user, req.params.id, req.body);
  return success(res, ticket, "更新成功");
});

export const addComment = asyncHandler(async (req, res) => {
  const ticket = await ticketService.addComment(req.user, req.params.id, req.body.content);
  return success(res, ticket, "评论已添加");
});

export const verify = asyncHandler(async (req, res) => {
  const ticket = await ticketService.verifyTicket(req.user, req.params.id);
  return success(res, ticket, "复验完成");
});

export const stats = asyncHandler(async (req, res) => {
  const result = await ticketService.getTicketStats(req.user, req.query);
  return success(res, result);
});
