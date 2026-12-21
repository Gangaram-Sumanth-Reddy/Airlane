create table public.testimonials (
  id uuid primary key,
  first_name text not null check (char_length(first_name) between 1 and 60),
  rating integer not null check (rating between 1 and 5),
  story text not null check (char_length(story) between 1 and 1200),
  allow_publication boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.testimonials enable row level security;
revoke all on public.testimonials from public, anon, authenticated;
grant select, insert on public.testimonials to service_role;
