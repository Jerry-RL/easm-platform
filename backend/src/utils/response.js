export const success = (res, data = null, message = "success", meta = null) => {
  const body = { code: 0, message, data };
  if (meta) {
    body.meta = meta;
  }
  return res.json(body);
};

export const paginated = (res, data, { page, pageSize, total }) => {
  return success(res, data, "success", {
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize),
  });
};

export class AppError extends Error {
  constructor(code, message, statusCode = 400) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
