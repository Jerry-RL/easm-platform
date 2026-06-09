import prisma from "../lib/prisma.js";

export const auditLog = (action, resourceType = null) => {
  return async (req, res, next) => {
    const originalJson = res.json.bind(res);

    res.json = (body) => {
      if (res.statusCode < 400) {
        prisma.auditLog
          .create({
            data: {
              userId: req.user?.id || null,
              orgId: req.user?.orgId || null,
              action,
              resourceType,
              resourceId: req.params?.id || null,
              ipAddress: req.ip || req.headers["x-forwarded-for"]?.toString(),
              userAgent: req.headers["user-agent"],
              detail: {
                method: req.method,
                path: req.originalUrl,
                body: sanitizeBody(req.body),
              },
              result: "success",
            },
          })
          .catch((err) => console.error("Audit log failed:", err.message));
      }

      return originalJson(body);
    };

    next();
  };
};

const sanitizeBody = (body) => {
  if (!body || typeof body !== "object") {
    return body;
  }

  const sanitized = { ...body };
  if (sanitized.password) sanitized.password = "***";
  if (sanitized.passwordHash) sanitized.passwordHash = "***";
  return sanitized;
};
