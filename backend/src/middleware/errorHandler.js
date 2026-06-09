import { AppError } from "../utils/response.js";

export const errorHandler = (err, req, res, _next) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
      data: null,
    });
  }

  if (err.name === "ValidationError") {
    return res.status(400).json({
      code: 40001,
      message: err.message,
      data: null,
    });
  }

  console.error("Unhandled error:", err);

  return res.status(500).json({
    code: 50001,
    message: process.env.NODE_ENV === "production" ? "服务器错误" : err.message,
    data: null,
  });
};

export const notFoundHandler = (_req, res) => {
  res.status(404).json({
    code: 40401,
    message: "接口不存在",
    data: null,
  });
};
