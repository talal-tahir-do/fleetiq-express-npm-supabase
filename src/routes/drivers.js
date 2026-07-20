const router = require("express").Router();
const { paginateQuery } = require("../utils/paginate");
const { nextId } = require("../utils/nextId");
const { supabase } = require("../lib/supabaseClient");

function toApi(row) {
  if (!row) return row;
  const { vehicle_id, hours_this_week, join_date, ...rest } = row;
  return { ...rest, vehicleId: vehicle_id, hoursThisWeek: hours_this_week, joinDate: join_date };
}

router.get("/", async (req, res, next) => {
  try {
    const { status } = req.query;
    let query = supabase.from("drivers").select("*", { count: "exact" }).order("name");
    if (status) query = query.eq("status", status);

    const { data, page, limit, total, totalPages } = await paginateQuery(query, req, { defaultLimit: 25, maxLimit: 100 });
    res.json({ count: total, drivers: data.map(toApi), pagination: { page, limit, total, totalPages } });
  } catch (err) {
    next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const { data: d, error } = await supabase.from("drivers").select("*").eq("id", req.params.id).maybeSingle();
    if (error) throw error;
    if (!d) return res.status(404).json({ error: "Driver not found" });
    res.json(toApi(d));
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const { name, license, phone, email } = req.body;
    if (!name || !license || !phone || !email) return res.status(400).json({ error: "All fields required" });

    const id = await nextId("drivers", "D", 3);
    const driver = {
      id,
      name,
      license,
      phone,
      email,
      status: "off_duty",
      vehicle_id: null,
      hours_this_week: 0,
      rating: 5.0,
      trips: 0,
      join_date: new Date().toISOString().split("T")[0],
    };
    const { data, error } = await supabase.from("drivers").insert(driver).select().single();
    if (error) throw error;
    res.status(201).json(toApi(data));
  } catch (err) {
    next(err);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const { vehicleId, hoursThisWeek, joinDate, ...rest } = req.body;
    const patch = { ...rest };
    if (vehicleId !== undefined) patch.vehicle_id = vehicleId;
    if (hoursThisWeek !== undefined) patch.hours_this_week = hoursThisWeek;
    if (joinDate !== undefined) patch.join_date = joinDate;
    delete patch.id;

    const { data, error } = await supabase.from("drivers").update(patch).eq("id", req.params.id).select().maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: "Driver not found" });
    res.json(toApi(data));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
