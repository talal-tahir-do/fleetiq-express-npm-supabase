const router = require("express").Router();
const { paginateQuery } = require("../utils/paginate");
const { nextId } = require("../utils/nextId");
const { supabase } = require("../lib/supabaseClient");

function toApi(row) {
  if (!row) return row;
  const { vehicle_id, driver_id, started_at, ended_at, distance_km, ...rest } = row;
  return {
    ...rest,
    vehicleId: vehicle_id,
    driverId: driver_id,
    startedAt: started_at,
    endedAt: ended_at,
    distanceKm: distance_km,
  };
}

router.get("/stats/summary", async (req, res, next) => {
  try {
    const { data: trips, error } = await supabase.from("trips").select("status, revenue, distance_km");
    if (error) throw error;

    const byStatus = trips.reduce((acc, t) => {
      acc[t.status] = (acc[t.status] || 0) + 1;
      return acc;
    }, {});
    res.json({
      total: trips.length,
      byStatus,
      revenueTotal: trips.reduce((a, t) => a + (t.revenue || 0), 0),
      distanceTotalKm: trips.reduce((a, t) => a + (t.distance_km || 0), 0),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const { vehicleId, status, driverId } = req.query;
    let query = supabase.from("trips").select("*", { count: "exact" }).order("started_at", { ascending: false });
    if (vehicleId) query = query.eq("vehicle_id", vehicleId);
    if (driverId) query = query.eq("driver_id", driverId);
    if (status) query = query.eq("status", status);

    const { data, page, limit, total, totalPages } = await paginateQuery(query, req, { defaultLimit: 20, maxLimit: 100 });
    res.json({ count: total, trips: data.map(toApi), pagination: { page, limit, total, totalPages } });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const { data: t, error } = await supabase.from("trips").select("*").eq("id", req.params.id).maybeSingle();
    if (error) throw error;
    if (!t) return res.status(404).json({ error: "Trip not found" });
    res.json(toApi(t));
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const { vehicleId, driverId, origin, destination, status } = req.body;
    if (!vehicleId || !origin || !destination) {
      return res.status(400).json({ error: "vehicleId, origin, destination required" });
    }

    const { data: vehicle, error: vErr } = await supabase.from("vehicles").select("id").eq("id", vehicleId).maybeSingle();
    if (vErr) throw vErr;
    if (!vehicle) return res.status(400).json({ error: "Unknown vehicle" });

    if (driverId) {
      const { data: driver, error: dErr } = await supabase.from("drivers").select("id").eq("id", driverId).maybeSingle();
      if (dErr) throw dErr;
      if (!driver) return res.status(400).json({ error: "Unknown driver" });
    }

    const st = status && ["scheduled", "active", "completed"].includes(status) ? status : "scheduled";
    const id = await nextId("trips", "T", 5);
    const trip = {
      id,
      vehicle_id: vehicleId,
      driver_id: driverId || null,
      origin,
      destination,
      status: st,
      started_at: st === "scheduled" ? null : new Date().toISOString(),
      ended_at: null,
      distance_km: 0,
      revenue: 0,
    };
    const { data, error } = await supabase.from("trips").insert(trip).select().single();
    if (error) throw error;
    res.status(201).json(toApi(data));
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const { data: existing, error: getErr } = await supabase.from("trips").select("*").eq("id", req.params.id).maybeSingle();
    if (getErr) throw getErr;
    if (!existing) return res.status(404).json({ error: "Trip not found" });

    const { vehicleId, driverId, startedAt, endedAt, distanceKm, ...rest } = req.body;
    const patch = { ...rest };
    if (vehicleId !== undefined) patch.vehicle_id = vehicleId;
    if (driverId !== undefined) patch.driver_id = driverId;
    if (startedAt !== undefined) patch.started_at = startedAt;
    if (endedAt !== undefined) patch.ended_at = endedAt;
    if (distanceKm !== undefined) patch.distance_km = distanceKm;
    delete patch.id;

    if (patch.status === "completed" && !existing.ended_at && patch.ended_at === undefined) {
      patch.ended_at = new Date().toISOString();
    }
    if (patch.status === "active" && !existing.started_at && patch.started_at === undefined) {
      patch.started_at = new Date().toISOString();
    }

    const { data, error } = await supabase.from("trips").update(patch).eq("id", req.params.id).select().single();
    if (error) throw error;
    res.json(toApi(data));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
