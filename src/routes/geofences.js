const router = require("express").Router();
const { paginateQuery } = require("../utils/paginate");
const { nextId } = require("../utils/nextId");
const { supabase } = require("../lib/supabaseClient");

function toApi(row) {
  if (!row) return row;
  const { center_lat, center_lng, radius_m, ...rest } = row;
  return { ...rest, centerLat: center_lat, centerLng: center_lng, radiusM: radius_m };
}

router.get("/stats/summary", async (req, res, next) => {
  try {
    const { data: geofences, error } = await supabase.from("geofences").select("type");
    if (error) throw error;
    const byType = geofences.reduce((acc, g) => {
      acc[g.type] = (acc[g.type] || 0) + 1;
      return acc;
    }, {});
    res.json({ total: geofences.length, byType });
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const { type } = req.query;
    let query = supabase.from("geofences").select("*", { count: "exact" }).order("name");
    if (type) query = query.eq("type", type);

    const { data, page, limit, total, totalPages } = await paginateQuery(query, req, { defaultLimit: 20, maxLimit: 100 });
    res.json({ count: total, geofences: data.map(toApi), pagination: { page, limit, total, totalPages } });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const { data: g, error } = await supabase.from("geofences").select("*").eq("id", req.params.id).maybeSingle();
    if (error) throw error;
    if (!g) return res.status(404).json({ error: "Geofence not found" });
    res.json(toApi(g));
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const { name, centerLat, centerLng, radiusM, type } = req.body;
    if (name == null || centerLat == null || centerLng == null || radiusM == null) {
      return res.status(400).json({ error: "name, centerLat, centerLng, radiusM required" });
    }
    const gType = type && ["depot", "warehouse", "hazard"].includes(type) ? type : "depot";
    const id = await nextId("geofences", "GF", 3);
    const geofence = {
      id,
      name: String(name),
      center_lat: Number(centerLat),
      center_lng: Number(centerLng),
      radius_m: Number(radiusM),
      type: gType,
    };
    const { data, error } = await supabase.from("geofences").insert(geofence).select().single();
    if (error) throw error;
    res.status(201).json(toApi(data));
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const { centerLat, centerLng, radiusM, ...rest } = req.body;
    const patch = { ...rest };
    if (centerLat !== undefined) patch.center_lat = centerLat;
    if (centerLng !== undefined) patch.center_lng = centerLng;
    if (radiusM !== undefined) patch.radius_m = radiusM;
    delete patch.id;

    const { data, error } = await supabase.from("geofences").update(patch).eq("id", req.params.id).select().maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: "Geofence not found" });
    res.json(toApi(data));
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const { data, error } = await supabase.from("geofences").delete().eq("id", req.params.id).select().maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: "Geofence not found" });
    res.json({ message: "Geofence deleted" });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
