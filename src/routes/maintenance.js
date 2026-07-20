const router = require("express").Router();
const { paginateQuery } = require("../utils/paginate");
const { nextId } = require("../utils/nextId");
const { supabase } = require("../lib/supabaseClient");

function toApi(row) {
  if (!row) return row;
  const { vehicle_id, due_date, odometer_km, ...rest } = row;
  return { ...rest, vehicleId: vehicle_id, dueDate: due_date, odometerKm: odometer_km };
}

router.get("/stats/summary", async (req, res, next) => {
  try {
    const { data: jobs, error } = await supabase.from("maintenance_jobs").select("status");
    if (error) throw error;
    const byStatus = jobs.reduce((acc, j) => {
      acc[j.status] = (acc[j.status] || 0) + 1;
      return acc;
    }, {});
    res.json({ total: jobs.length, byStatus });
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const { vehicleId, status, type } = req.query;
    let query = supabase.from("maintenance_jobs").select("*", { count: "exact" }).order("due_date");
    if (vehicleId) query = query.eq("vehicle_id", vehicleId);
    if (status) query = query.eq("status", status);
    if (type) query = query.eq("type", type);

    const { data, page, limit, total, totalPages } = await paginateQuery(query, req, { defaultLimit: 20, maxLimit: 100 });
    res.json({ count: total, jobs: data.map(toApi), pagination: { page, limit, total, totalPages } });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const { data: j, error } = await supabase.from("maintenance_jobs").select("*").eq("id", req.params.id).maybeSingle();
    if (error) throw error;
    if (!j) return res.status(404).json({ error: "Maintenance job not found" });
    res.json(toApi(j));
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const { vehicleId, type, dueDate, notes, status } = req.body;
    if (!vehicleId || !type || !dueDate) return res.status(400).json({ error: "vehicleId, type, dueDate required" });

    const { data: vehicle, error: vErr } = await supabase.from("vehicles").select("id").eq("id", vehicleId).maybeSingle();
    if (vErr) throw vErr;
    if (!vehicle) return res.status(400).json({ error: "Unknown vehicle" });

    const st = status && ["open", "scheduled", "done"].includes(status) ? status : "scheduled";
    const id = await nextId("maintenance_jobs", "M", 4);
    const job = {
      id,
      vehicle_id: vehicleId,
      type: String(type),
      due_date: String(dueDate),
      status: st,
      odometer_km: Number(req.body.odometerKm) || 0,
      notes: notes ? String(notes) : "",
    };
    const { data, error } = await supabase.from("maintenance_jobs").insert(job).select().single();
    if (error) throw error;
    res.status(201).json(toApi(data));
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const { vehicleId, dueDate, odometerKm, ...rest } = req.body;
    const patch = { ...rest };
    if (vehicleId !== undefined) patch.vehicle_id = vehicleId;
    if (dueDate !== undefined) patch.due_date = dueDate;
    if (odometerKm !== undefined) patch.odometer_km = odometerKm;
    delete patch.id;

    const { data, error } = await supabase.from("maintenance_jobs").update(patch).eq("id", req.params.id).select().maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: "Maintenance job not found" });
    res.json(toApi(data));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
