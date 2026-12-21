create table if not exists public.bookings (
  id text primary key,
  idempotency_key uuid not null unique,
  trip_type text not null check (trip_type in ('Airport Pickup', 'Airport Drop')),
  airport text not null, pickup text not null, drop_location text not null,
  date date not null, time time not null, flight text not null default '',
  name text not null, phone text not null, email text not null,
  vehicle text not null check (vehicle in ('Hatchback', 'Sedan', 'SUV', 'Tempo Traveller')),
  fare integer not null check (fare >= 0),
  status text not null default 'Confirmed' check (status in ('Confirmed', 'Assigned', 'Completed', 'Cancelled')),
  created_at timestamptz not null default now(),
  driver_name text, driver_phone text, vehicle_registration text, vehicle_details text
);
create index if not exists bookings_created_at_idx on public.bookings (created_at desc);
create index if not exists bookings_date_status_idx on public.bookings (date, status);
alter table public.bookings enable row level security;
revoke all on public.bookings from anon, authenticated;

create table if not exists public.notification_attempts (
  id bigint generated always as identity primary key,
  booking_id text not null references public.bookings(id) on delete cascade,
  channel text not null,
  status text not null check (status in ('sent', 'not_configured', 'failed')),
  attempt integer not null check (attempt >= 0), error text,
  created_at timestamptz not null default now()
);
create index if not exists notification_attempts_booking_idx on public.notification_attempts (booking_id, created_at desc);
alter table public.notification_attempts enable row level security;
revoke all on public.notification_attempts from anon, authenticated;
