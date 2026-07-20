-- FleetIQ initial schema
-- Run this against your Supabase project, e.g. via the SQL editor or:
--   supabase db push
-- (from a project linked with `supabase link`).

create extension if not exists pgcrypto;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password text not null,
  role text not null default 'viewer' check (role in ('admin', 'manager', 'viewer')),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists drivers (
  id text primary key,
  name text not null,
  license text not null,
  phone text not null,
  email text not null,
  status text not null default 'off_duty' check (status in ('on_duty', 'off_duty', 'on_break')),
  vehicle_id text,
  hours_this_week numeric not null default 0,
  rating numeric not null default 5.0,
  trips integer not null default 0,
  join_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists vehicles (
  id text primary key,
  plate text not null,
  type text not null,
  make text not null,
  model text not null,
  year integer not null,
  status text not null default 'idle' check (status in ('active', 'idle', 'maintenance')),
  driver_id text references drivers(id) on delete set null,
  lat double precision not null default 0,
  lng double precision not null default 0,
  speed numeric not null default 0,
  fuel numeric not null default 100,
  odometer numeric not null default 0,
  last_service date,
  depot text,
  created_at timestamptz not null default now()
);

alter table drivers
  add constraint drivers_vehicle_id_fkey foreign key (vehicle_id) references vehicles(id) on delete set null;

create table if not exists alerts (
  id text primary key,
  vehicle_id text references vehicles(id) on delete cascade,
  type text not null,
  severity text not null check (severity in ('high', 'medium', 'low')),
  message text not null,
  timestamp timestamptz not null default now(),
  resolved boolean not null default false,
  resolved_at timestamptz
);

create table if not exists trips (
  id text primary key,
  vehicle_id text not null references vehicles(id) on delete cascade,
  driver_id text references drivers(id) on delete set null,
  origin text not null,
  destination text not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'active', 'completed')),
  started_at timestamptz,
  ended_at timestamptz,
  distance_km numeric not null default 0,
  revenue numeric not null default 0
);

create table if not exists geofences (
  id text primary key,
  name text not null,
  center_lat double precision not null,
  center_lng double precision not null,
  radius_m numeric not null,
  type text not null default 'depot' check (type in ('depot', 'warehouse', 'hazard'))
);

create table if not exists maintenance_jobs (
  id text primary key,
  vehicle_id text not null references vehicles(id) on delete cascade,
  type text not null,
  due_date date not null,
  status text not null default 'scheduled' check (status in ('open', 'scheduled', 'done')),
  odometer_km numeric not null default 0,
  notes text default ''
);

create index if not exists idx_vehicles_status on vehicles(status);
create index if not exists idx_drivers_status on drivers(status);
create index if not exists idx_alerts_resolved on alerts(resolved);
create index if not exists idx_trips_vehicle_id on trips(vehicle_id);
create index if not exists idx_trips_driver_id on trips(driver_id);
create index if not exists idx_maintenance_vehicle_id on maintenance_jobs(vehicle_id);

-- Row Level Security: the API server talks to Supabase with the
-- service_role key (see src/lib/supabaseClient.js), which bypasses RLS.
-- Enabling it here still protects the data if the anon/public key is ever
-- exposed to a browser client directly.
alter table users enable row level security;
alter table drivers enable row level security;
alter table vehicles enable row level security;
alter table alerts enable row level security;
alter table trips enable row level security;
alter table geofences enable row level security;
alter table maintenance_jobs enable row level security;
