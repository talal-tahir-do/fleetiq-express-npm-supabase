const router = require("express").Router();
const { supabase } = require("../lib/supabaseClient");

router.get("/fleet", async (req, res, next) => {
  try {
    const [{ data: vehicles, error: vErr }, { data: drivers, error: dErr }, { data: alerts, error: aErr }] = await Promise.all([
      supabase.from("vehicles").select("status, fuel, speed, depot"),
      supabase.from("drivers").select("status"),
      supabase.from("alerts").select("resolved"),
    ]);
    if (vErr) throw vErr;
    if (dErr) throw dErr;
    if (aErr) throw aErr;

    const active = vehicles.filter((v) => v.status === "active").length;
    const idle = vehicles.filter((v) => v.status === "idle").length;
    const maintenance = vehicles.filter((v) => v.status === "maintenance").length;
    const avgFuel = Math.round(vehicles.reduce((a, v) => a + v.fuel, 0) / vehicles.length);
    const moving = vehicles.filter((v) => v.speed > 0);
    const avgSpeed = Math.round(moving.reduce((a, v) => a + v.speed, 0) / Math.max(1, moving.length));
    const depots = new Set(vehicles.map((v) => v.depot).filter(Boolean)).size;

    res.json({
      totalVehicles: vehicles.length,
      active,
      idle,
      maintenance,
      avgFuel,
      avgSpeed,
      totalDrivers: drivers.length,
      driversOnDuty: drivers.filter((d) => d.status === "on_duty").length,
      depots,
      openAlerts: alerts.filter((a) => !a.resolved).length,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/operations", async (req, res, next) => {
  try {
    const [{ data: trips, error: tErr }, { data: jobs, error: jErr }, { count: geofencesTotal, error: gErr }] = await Promise.all([
      supabase.from("trips").select("status, revenue"),
      supabase.from("maintenance_jobs").select("status"),
      supabase.from("geofences").select("id", { count: "exact", head: true }),
    ]);
    if (tErr) throw tErr;
    if (jErr) throw jErr;
    if (gErr) throw gErr;

    const tripsByStatus = trips.reduce((acc, t) => {
      acc[t.status] = (acc[t.status] || 0) + 1;
      return acc;
    }, {});
    const maintenanceByStatus = jobs.reduce((acc, j) => {
      acc[j.status] = (acc[j.status] || 0) + 1;
      return acc;
    }, {});

    res.json({
      tripsTotal: trips.length,
      tripsByStatus,
      maintenanceTotal: jobs.length,
      maintenanceByStatus,
      geofencesTotal: geofencesTotal || 0,
      revenueTotal: trips.reduce((a, t) => a + (t.revenue || 0), 0),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/speed-history", (req, res) => {
  const hours = Array.from({ length: 24 }, (_, i) => ({
    hour: `${String(i).padStart(2, "0")}:00`,
    avgSpeed: Math.floor(20 + Math.random() * 60),
  }));
  res.json(hours);
});

router.get("/fuel-consumption", (req, res) => {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => ({
    day: d,
    liters: Math.floor(80 + Math.random() * 120),
  }));
  res.json(days);
});

router.get("/top-drivers", async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from("drivers")
      .select("id, name, rating, trips, hours_this_week")
      .order("rating", { ascending: false });
    if (error) throw error;
    res.json(data.map((d) => ({ id: d.id, name: d.name, rating: d.rating, trips: d.trips, hoursThisWeek: d.hours_this_week })));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
