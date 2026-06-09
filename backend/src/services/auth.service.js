import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";
import {
  signAccessToken,
  signRefreshToken,
  verifyToken,
} from "../middleware/auth.js";
import { AppError } from "../utils/response.js";

export const login = async ({ email, password }) => {
  const user = await prisma.user.findUnique({
    where: { email },
    include: { organization: true },
  });

  if (!user || user.status !== "active") {
    throw new AppError(40101, "邮箱或密码错误", 401);
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);

  if (!isValid) {
    throw new AppError(40101, "邮箱或密码错误", 401);
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const tokenPayload = {
    id: user.id,
    email: user.email,
    role: user.role,
    orgId: user.orgId,
    dataScope: user.dataScope,
  };

  return {
    accessToken: signAccessToken(tokenPayload),
    refreshToken: signRefreshToken({ id: user.id }),
    expiresIn: 3600,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      orgId: user.orgId,
      orgName: user.organization.name,
    },
  };
};

export const refresh = async (refreshToken) => {
  if (!refreshToken) {
    throw new AppError(40001, "refreshToken 不能为空", 400);
  }

  let decoded;

  try {
    decoded = verifyToken(refreshToken);
  } catch {
    throw new AppError(40101, "Refresh Token 无效", 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.id },
    include: { organization: true },
  });

  if (!user || user.status !== "active") {
    throw new AppError(40101, "用户不存在或已禁用", 401);
  }

  const tokenPayload = {
    id: user.id,
    email: user.email,
    role: user.role,
    orgId: user.orgId,
    dataScope: user.dataScope,
  };

  return {
    accessToken: signAccessToken(tokenPayload),
    refreshToken: signRefreshToken({ id: user.id }),
    expiresIn: 3600,
  };
};

export const getProfile = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { organization: true },
  });

  if (!user) {
    throw new AppError(40401, "用户不存在", 404);
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    orgId: user.orgId,
    orgName: user.organization.name,
    dataScope: user.dataScope,
    lastLoginAt: user.lastLoginAt,
  };
};
