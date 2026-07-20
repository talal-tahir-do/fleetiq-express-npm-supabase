const { supabase } = require("../lib/supabaseClient");

/**
 * Generate the next friendly id for a table, e.g. nextId("vehicles", "V", 3) -> "V061".
 * Demo-grade only: based on row count, not safe under concurrent inserts.
 */
exports.nextId = async (table, prefix, pad) => {
  const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true });
  if (error) throw error;
  return prefix + String((count || 0) + 1).padStart(pad, "0");
};
