/**
 * Apply ?page=&limit= query params to a Supabase/PostgREST query builder and
 * run it. `queryBuilder` must already have `.select("*", { count: "exact" })`
 * and any `.eq()`/`.order()` filters applied — this only adds `.range()`.
 * @param {import("@supabase/supabase-js").PostgrestFilterBuilder} queryBuilder
 * @param {import("express").Request} req
 * @param {{ defaultLimit?: number; maxLimit?: number }} [opts]
 */
exports.paginateQuery = async (queryBuilder, req, opts = {}) => {
  const defaultLimit = opts.defaultLimit ?? 25;
  const maxLimit = opts.maxLimit ?? 100;
  const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
  let limit = parseInt(String(req.query.limit || String(defaultLimit)), 10) || defaultLimit;
  limit = Math.min(maxLimit, Math.max(1, limit));
  const offset = (page - 1) * limit;

  const { data, error, count } = await queryBuilder.range(offset, offset + limit - 1);
  if (error) throw error;

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return { data: data || [], page, limit, total, totalPages };
};
