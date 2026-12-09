-- Paste this whole file into Supabase > SQL Editor > New query > Run.
create table sessions (
  id text primary key,
  status text not null default 'waiting',
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  p1_email text not null, p1_city text, p1_note text, p1_photos jsonb not null,
  p2_email text, p2_city text, p2_note text,
  caption text, filter text, final_strip text
);
create index on sessions (p1_email);
create index on sessions (p2_email);
create index on sessions (created_at);

create table otps (
  email text primary key,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0
);
create table rate (key text primary key, count int not null, reset_at timestamptz not null);
create table subscribers (email text primary key, created_at timestamptz not null default now());

-- Lock every table so the public internet can't read it. Only your server key can.
alter table sessions enable row level security;
alter table otps enable row level security;
alter table rate enable row level security;
alter table subscribers enable row level security;

-- Email log (shown in the admin page)
create table email_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null,
  to_email text not null,
  subject text,
  status text not null,
  session_id text,
  error text
);
create index on email_log (created_at);
create index on email_log (to_email);
alter table email_log enable row level security;

-- Nudge emails (reminder to Partner 1 after about a day)
alter table sessions add column if not exists nudged_at timestamptz;

-- Let the server's secret key use the tables
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
