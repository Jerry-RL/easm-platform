import jwt from "jsonwebtoken";
import config from "../config/index.js";
import { AppError } from "../utils/response.js";

export const signAccessToken = (payload) => {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.accessExpiresIn,
  });
};

export const signRefreshToken = (payload) => {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.refreshExpiresIn,
  });
};

export const verifyToken = (token) => {
  return jwt.verify(token, config.jwt.secret);
};

export const authenticate = (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    return next(new AppError(40101, "未认证", 401));
  }

  const token = authHeader.slice(7);

  try {
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch {
    next(new AppError(40101, "Token 无效或已过期", 401));
  }
};

const ROLE_PERMISSIONS = {
  super_admin: ["*"],
  security_admin: [
    "org:read",
    "org:write",
    "clue:*",
    "scan:*",
    "asset:*",
    "user:read",
  ],
  analyst: ["clue:read", "clue:write", "scan:*", "asset:*"],
  owner: ["asset:read", "asset:claim"],
  viewer: ["asset:read", "scan:read", "clue:read"],
};

export const authorize = (...permissions) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(40101, "未认证", 401));
    }

    const rolePerms = ROLE_PERMISSIONS[req.user.role] || [];

    if (rolePerms.includes("*")) {
      return next();
    }

    const hasPermission = permissions.some((perm) => {
      const [resource] = perm.split(":");
      return (
        rolePerms.includes(perm) ||
        rolePerms.includes(`${resource}:*`) ||
        rolePerms.includes("*")
      );
    });

    if (!hasPermission) {
      return next(new AppError(40301, "无权限", 403));
    }

    next();
  };
};
