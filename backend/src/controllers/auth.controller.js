import Joi from "joi";
import * as authService from "../services/auth.service.js";
import { asyncHandler, success } from "../utils/response.js";

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
});

const refreshSchema = Joi.object({
  refreshToken: Joi.string().required(),
});

export const login = asyncHandler(async (req, res) => {
  const { error, value } = loginSchema.validate(req.body);

  if (error) {
    return res.status(400).json({ code: 40001, message: error.message, data: null });
  }

  const result = await authService.login(value);
  return success(res, result);
});

export const refresh = asyncHandler(async (req, res) => {
  const { error, value } = refreshSchema.validate(req.body);

  if (error) {
    return res.status(400).json({ code: 40001, message: error.message, data: null });
  }

  const result = await authService.refresh(value.refreshToken);
  return success(res, result);
});

export const logout = asyncHandler(async (_req, res) => {
  return success(res, null, "已退出登录");
});

export const getProfile = asyncHandler(async (req, res) => {
  const profile = await authService.getProfile(req.user.id);
  return success(res, profile);
});
