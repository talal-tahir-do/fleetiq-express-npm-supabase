const router = require("express").Router();
const { paginateQuery } = require("../utils/paginate");
const { nextId } = require("../utils/nextId");
const { supabase } = require("../lib/supabaseClient");

function toApi(row) {
  if (!row) return row;
  const { driver_id, last_service, ...rest } = row;
  return { ...rest, driverId: driver_id, lastService: last_service };
}

// GET /api/vehicles
router.get("/", async (req, res, next) => {
  try {
    const { status, type, depot } = req.query;
    let query = supabase.from("vehicles").select("*", { count: "exact" }).order("id");
    if (status) query = query.eq("status", status);
    if (type) query = query.eq("type", type);
    if (depot) query = query.eq("depot", depot);

    const { data, page, limit, total, totalPages } = await paginateQuery(query, req, { defaultLimit: 25, maxLimit: 100 });
    res.json({ count: total, vehicles: data.map(toApi), pagination: { page, limit, total, totalPages } });
  } catch (err) {
    next(err);
  }
});

// GET /api/vehicles/:id
router.get("/:id", async (req, res, next) => {
  try {
    const { data: v, error } = await supabase.from("vehicles").select("*").eq("id", req.params.id).maybeSingle();
    if (error) throw error;
    if (!v) return res.status(404).json({ error: "Vehicle not found" });
    res.json(toApi(v));
  } catch (err) {
    next(err);
  }
});

// POST /api/vehicles
router.post("/", async (req, res, next) => {
  try {
    const { plate, type, make, model, year, depot } = req.body;
    if (!plate || !type || !make || !model) return res.status(400).json({ error: "plate, type, make, model required" });

    const id = await nextId("vehicles", "V", 3);
    const vehicle = {
      id,
      plate,
      type,
      make,
      model,
      year: year || new Date().getFullYear(),
      status: "idle",
      driver_id: null,
      lat: 40.7128,
      lng: -74.006,
      speed: 0,
      fuel: 100,
      odometer: 0,
      last_service: new Date().toISOString().split("T")[0],
      depot: depot || "Manhattan",
    };
    const { data, error } = await supabase.from("vehicles").insert(vehicle).select().single();
    if (error) throw error;
    res.status(201).json(toApi(data));
  } catch (err) {
    next(err);
  }
});

// PATCH /api/vehicles/:id
router.patch("/:id", async (req, res, next) => {
  try {
    const { driverId, lastService, ...rest } = req.body;
    const patch = { ...rest };
    if (driverId !== undefined) patch.driver_id = driverId;
    if (lastService !== undefined) patch.last_service = lastService;
    delete patch.id;

    const { data, error } = await supabase.from("vehicles").update(patch).eq("id", req.params.id).select().maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: "Vehicle not found" });
    res.json(toApi(data));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/vehicles/:id
router.delete("/:id", async (req, res, next) => {
  try {
    const { data, error } = await supabase.from("vehicles").delete().eq("id", req.params.id).select().maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: "Vehicle not found" });
    res.json({ message: "Vehicle deleted" });
  } catch (err) {
    next(err);
  }
});

// GET /api/vehicles/:id/history  — mock route history
router.get("/:id/history", async (req, res, next) => {
  try {
    const { data: v, error } = await supabase.from("vehicles").select("*").eq("id", req.params.id).maybeSingle();
    if (error) throw error;
    if (!v) return res.status(404).json({ error: "Vehicle not found" });

    const history = Array.from({ length: 10 }, (_, i) => ({
      timestamp: new Date(Date.now() - i * 600000).toISOString(),
      lat: v.lat + (Math.random() - 0.5) * 0.05,
      lng: v.lng + (Math.random() - 0.5) * 0.05,
      speed: Math.floor(Math.random() * 80),
      fuel: Math.max(10, v.fuel - i * 2),
    }));
    res.json({ vehicleId: v.id, history });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
