const { supabase } = require("../lib/supabaseClient");

exports.startGPSBroadcast = (io) => {
  setInterval(async () => {
    try {
      const { data: vehicles, error } = await supabase
        .from("vehicles")
        .select("id, plate, lat, lng, speed, fuel, status")
        .eq("status", "active");
      if (error) throw error;
      if (!vehicles.length) return;

      const updates = vehicles.map((v) => ({
        id: v.id,
        plate: v.plate,
        status: v.status,
        lat: v.lat + (Math.random() - 0.5) * 0.004,
        lng: v.lng + (Math.random() - 0.5) * 0.004,
        speed: Math.max(0, Math.min(120, v.speed + (Math.random() - 0.5) * 10)),
        fuel: Math.max(0, v.fuel - 0.01),
      }));

      // Persist the simulated movement back to Supabase. These vehicles
      // already exist, so plain per-row updates (not upsert) avoid tripping
      // NOT NULL checks on columns we don't touch here.
      await Promise.all(
        updates.map((v) =>
          supabase.from("vehicles").update({ lat: v.lat, lng: v.lng, speed: v.speed, fuel: v.fuel }).eq("id", v.id)
        )
      );

      io.to("fleet").emit("gps:update", {
        timestamp: new Date().toISOString(),
        vehicles: updates.map((v) => ({
          id: v.id,
          plate: v.plate,
          lat: v.lat,
          lng: v.lng,
          speed: Math.round(v.speed),
          fuel: Math.round(v.fuel),
          status: v.status,
        })),
      });
    } catch (err) {
      console.error("GPS broadcast error:", err.message);
    }
  }, 2000);
};
