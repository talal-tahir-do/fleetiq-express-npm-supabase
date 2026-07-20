const { createClient } = require("@supabase/supabase-js");

// Polyfill for Node < 22, which lacks a global WebSocket — supabase-js's
// realtime client throws at construction time without one, even though this
// app only uses the REST query builder, not realtime subscriptions.
if (typeof globalThis.WebSocket === "undefined") {
  globalThis.WebSocket = require("ws");
}

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error(
    "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Copy .env.example to .env and fill in your Supabase project credentials."
  );
}

// Server-side client — uses the service role key, which bypasses Row Level
// Security. Never ship this key to a browser/client.
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

module.exports = { supabase };
