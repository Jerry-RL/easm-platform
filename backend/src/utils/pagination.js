export const parsePagination = (query) => {
  const page = Math.max(1, parseInt(query.page || "1", 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(query.pageSize || "20", 10)));
  const sortBy = query.sortBy || "createdAt";
  const sortOrder = query.sortOrder === "asc" ? "asc" : "desc";

  return { page, pageSize, skip: (page - 1) * pageSize, sortBy, sortOrder };
};

export const buildOrderBy = (sortBy, sortOrder, allowedFields) => {
  const field = allowedFields.includes(sortBy) ? sortBy : allowedFields[0];
  return { [field]: sortOrder };
};
