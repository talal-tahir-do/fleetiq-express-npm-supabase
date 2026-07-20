// One-time/idempotent seed: populates a Supabase project with FleetIQ demo
// data (from src/data/seed.js). Run after applying supabase/migrations/0001_init.sql:
//
//   npm run db:seed
//
require("dotenv").config();
const { supabase } = require("../src/lib/supabaseClient");
const { USERS, DRIVERS, VEHICLES, ALERTS, TRIPS, GEOFENCES, MAINTENANCE_JOBS } = require("../src/data/seed");

async function upsert(table, rows, onConflict = "id") {
  if (!rows.length) return;
  const { error } = await supabase.from(table).upsert(rows, { onConflict });
  if (error) throw new Error(`Seeding ${table} failed: ${error.message}`);
  console.log(`  ${table}: ${rows.length} rows`);
}

async function main() {
  console.log("Seeding Supabase project with FleetIQ demo data...");

  // Drivers and vehicles reference each other; insert drivers first without
  // vehicle_id, then vehicles, then backfill driver.vehicle_id.
  await upsert(
    "drivers",
    DRIVERS.map(({ vehicleId, hoursThisWeek, joinDate, ...d }) => ({
      ...d,
      vehicle_id: null,
      hours_this_week: hoursThisWeek,
      join_date: joinDate,
    }))
  );

  await upsert(
    "vehicles",
    VEHICLES.map(({ driverId, lastService, ...v }) => ({
      ...v,
      driver_id: driverId,
      last_service: lastService,
    }))
  );

  for (const d of DRIVERS) {
    if (!d.vehicleId) continue;
    const { error } = await supabase.from("drivers").update({ vehicle_id: d.vehicleId }).eq("id", d.id);
    if (error) throw new Error(`Backfilling driver ${d.id} failed: ${error.message}`);
  }
  console.log(`  drivers.vehicle_id backfilled`);

  await upsert(
    "alerts",
    ALERTS.map(({ vehicleId, ...a }) => ({ ...a, vehicle_id: vehicleId }))
  );

  await upsert(
    "trips",
    TRIPS.map(({ vehicleId, driverId, startedAt, endedAt, distanceKm, ...t }) => ({
      ...t,
      vehicle_id: vehicleId,
      driver_id: driverId,
      started_at: startedAt,
      ended_at: endedAt,
      distance_km: distanceKm,
    }))
  );

  await upsert(
    "geofences",
    GEOFENCES.map(({ centerLat, centerLng, radiusM, ...g }) => ({
      ...g,
      center_lat: centerLat,
      center_lng: centerLng,
      radius_m: radiusM,
    }))
  );

  await upsert(
    "maintenance_jobs",
    MAINTENANCE_JOBS.map(({ vehicleId, dueDate, odometerKm, ...m }) => ({
      ...m,
      vehicle_id: vehicleId,
      due_date: dueDate,
      odometer_km: odometerKm,
    }))
  );

  await upsert("users", USERS, "email");

  console.log("Done. Demo login: admin@fleetiq.com / password123");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
