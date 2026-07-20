const router = require("express").Router();
const { paginateQuery } = require("../utils/paginate");
const { nextId } = require("../utils/nextId");
const { supabase } = require("../lib/supabaseClient");

function toApi(row) {
  if (!row) return row;
  const { vehicle_id, resolved_at, ...rest } = row;
  return { ...rest, vehicleId: vehicle_id, ...(resolved_at !== undefined ? { resolvedAt: resolved_at } : {}) };
}

router.get("/", async (req, res, next) => {
  try {
    const { resolved, severity } = req.query;
    let query = supabase.from("alerts").select("*", { count: "exact" }).order("timestamp", { ascending: false });
    if (resolved !== undefined) query = query.eq("resolved", resolved === "true");
    if (severity) query = query.eq("severity", severity);

    const { data, page, limit, total, totalPages } = await paginateQuery(query, req, { defaultLimit: 20, maxLimit: 100 });
    res.json({ count: total, alerts: data.map(toApi), pagination: { page, limit, total, totalPages } });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const { vehicleId, type, severity, message } = req.body;
    if (!vehicleId || !type || !severity || !message) return res.status(400).json({ error: "All fields required" });

    const id = await nextId("alerts", "A", 4);
    const alert = { id, vehicle_id: vehicleId, type, severity, message, timestamp: new Date().toISOString(), resolved: false };
    const { data, error } = await supabase.from("alerts").insert(alert).select().single();
    if (error) throw error;
    res.status(201).json(toApi(data));
  } catch (err) {
    next(err);
  }
});

router.patch("/:id/resolve", async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from("alerts")
      .update({ resolved: true, resolved_at: new Date().toISOString() })
      .eq("id", req.params.id)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: "Alert not found" });
    res.json(toApi(data));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
