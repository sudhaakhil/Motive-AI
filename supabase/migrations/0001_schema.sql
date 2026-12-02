-- =====================================================================
-- Motive AI — 0001: core schema
-- Run in Supabase SQL Editor (in order: 0001 → 0002 → 0003 → 0004)
-- or with the Supabase CLI: `supabase db push`.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Helper: keep updated_at current
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Vehicle catalog (shared, read-only for users)
-- ---------------------------------------------------------------------
create table if not exists public.vehicle_makes (
  id          bigint generated always as identity primary key,
  name        text not null,
  country     text,
  source      text not null default 'curated_india'
              check (source in ('curated_india', 'nhtsa_vpic', 'user_custom')),
  external_id text,
  created_at  timestamptz not null default now()
);
create unique index if not exists vehicle_makes_name_key on public.vehicle_makes (lower(name));

create table if not exists public.vehicle_models (
  id             bigint generated always as identity primary key,
  make_id        bigint not null references public.vehicle_makes(id) on delete cascade,
  name           text not null,
  source         text not null default 'curated_india'
                 check (source in ('curated_india', 'nhtsa_vpic', 'user_custom')),
  discontinued   boolean not null default false,
  created_at     timestamptz not null default now()
);
create unique index if not exists vehicle_models_make_name_key
  on public.vehicle_models (make_id, lower(name));

-- ---------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id                 uuid primary key references auth.users(id) on delete cascade,
  full_name          text check (char_length(full_name) <= 100),
  city               text check (char_length(city) <= 100),
  active_vehicle_id  uuid,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile automatically when a user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 100))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Vehicles
-- ---------------------------------------------------------------------
create table if not exists public.vehicles (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  make               text not null check (char_length(make) between 1 and 60),
  model              text not null check (char_length(model) between 1 and 80),
  variant            text check (char_length(variant) <= 80),
  is_custom_model    boolean not null default false,
  year               int  not null check (year between 1950 and 2100),
  fuel_type          text not null check (fuel_type in ('petrol','diesel','cng','lpg','electric','hybrid','plug_in_hybrid','other')),
  transmission       text not null check (transmission in ('manual','automatic','amt','cvt','dct','other')),
  odometer_km        int  not null default 0 check (odometer_km between 0 and 2000000),
  nickname           text check (char_length(nickname) <= 60),
  registration       text check (char_length(registration) <= 20),
  purchase_date      date,
  last_service_date  date,
  image_path         text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists vehicles_user_idx on public.vehicles (user_id);
create trigger vehicles_updated_at before update on public.vehicles
  for each row execute function public.set_updated_at();

alter table public.profiles
  drop constraint if exists profiles_active_vehicle_fk;
alter table public.profiles
  add constraint profiles_active_vehicle_fk
  foreign key (active_vehicle_id) references public.vehicles(id) on delete set null;

-- Odometer history
create table if not exists public.odometer_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  vehicle_id  uuid not null references public.vehicles(id) on delete cascade,
  reading_km  int  not null check (reading_km between 0 and 2000000),
  source      text not null default 'manual' check (source in ('manual','service_record','vehicle_created')),
  recorded_at timestamptz not null default now()
);
create index if not exists odometer_logs_vehicle_idx on public.odometer_logs (vehicle_id, recorded_at desc);

-- ---------------------------------------------------------------------
-- AI damage inspections (exterior photo analysis)
-- ---------------------------------------------------------------------
create table if not exists public.damage_inspections (
  id                                  uuid primary key default gen_random_uuid(),
  user_id                             uuid not null references auth.users(id) on delete cascade,
  vehicle_id                          uuid not null references public.vehicles(id) on delete cascade,
  image_path                          text not null,
  report                              jsonb not null,
  summary                             text,
  image_quality                       text,
  professional_inspection_recommended boolean,
  ai_provider                         text,
  ai_model                            text,
  saved                               boolean not null default false,
  created_at                          timestamptz not null default now()
);
create index if not exists damage_inspections_user_idx on public.damage_inspections (user_id, created_at desc);
create index if not exists damage_inspections_vehicle_idx on public.damage_inspections (vehicle_id, created_at desc);

-- ---------------------------------------------------------------------
-- Diagnostic reports (dashboard warning-light analysis, saved complaints)
-- ---------------------------------------------------------------------
create table if not exists public.diagnostic_reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  vehicle_id  uuid not null references public.vehicles(id) on delete cascade,
  kind        text not null check (kind in ('warning_light','symptom')),
  title       text not null check (char_length(title) <= 200),
  description text check (char_length(description) <= 4000),
  image_path  text,
  report      jsonb,
  urgency     text,
  ai_provider text,
  ai_model    text,
  saved       boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists diagnostic_reports_user_idx on public.diagnostic_reports (user_id, created_at desc);
create index if not exists diagnostic_reports_vehicle_idx on public.diagnostic_reports (vehicle_id, created_at desc);

-- ---------------------------------------------------------------------
-- AI assistant conversations
-- ---------------------------------------------------------------------
create table if not exists public.ai_conversations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  vehicle_id  uuid references public.vehicles(id) on delete set null,
  title       text not null default 'New conversation' check (char_length(title) <= 120),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists ai_conversations_user_idx on public.ai_conversations (user_id, updated_at desc);
create trigger ai_conversations_updated_at before update on public.ai_conversations
  for each row execute function public.set_updated_at();

create table if not exists public.ai_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  role            text not null check (role in ('user','assistant')),
  content         text not null check (char_length(content) <= 20000),
  safety_flag     boolean not null default false,
  created_at      timestamptz not null default now()
);
create index if not exists ai_messages_conversation_idx on public.ai_messages (conversation_id, created_at);

-- ---------------------------------------------------------------------
-- Service records
-- ---------------------------------------------------------------------
create table if not exists public.service_records (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  vehicle_id        uuid not null references public.vehicles(id) on delete cascade,
  service_date      date not null,
  odometer_km       int check (odometer_km between 0 and 2000000),
  service_type      text not null check (service_type in ('general_service','repair','inspection','tyres','battery','oil_change','body_work','ac_service','other')),
  items             text[] not null default '{}',
  description       text check (char_length(description) <= 4000),
  cost              numeric(12,2) check (cost >= 0),
  currency          text not null default 'INR' check (char_length(currency) = 3),
  workshop_name     text check (char_length(workshop_name) <= 120),
  workshop_address  text check (char_length(workshop_address) <= 300),
  invoice_path      text,
  created_at        timestamptz not null default now()
);
create index if not exists service_records_vehicle_idx on public.service_records (vehicle_id, service_date desc);
create index if not exists service_records_user_idx on public.service_records (user_id, service_date desc);

-- ---------------------------------------------------------------------
-- Maintenance schedules (user-configured intervals — never invented)
-- ---------------------------------------------------------------------
create table if not exists public.maintenance_schedules (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  vehicle_id       uuid not null references public.vehicles(id) on delete cascade,
  item             text not null check (item in ('engine_oil','oil_filter','air_filter','cabin_filter','fuel_filter','tyres','tyre_rotation','brake_inspection','battery','coolant','general_service','insurance_expiry','puc_expiry','other')),
  label            text check (char_length(label) <= 80),
  interval_km      int check (interval_km between 100 and 500000),
  interval_months  int check (interval_months between 1 and 120),
  last_done_date   date,
  last_done_km     int check (last_done_km between 0 and 2000000),
  due_date         date,
  interval_source  text not null default 'user' check (interval_source in ('user','owner_manual','manufacturer_verified')),
  notes            text check (char_length(notes) <= 1000),
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint maintenance_has_rule check (interval_km is not null or interval_months is not null or due_date is not null)
);
create index if not exists maintenance_vehicle_idx on public.maintenance_schedules (vehicle_id);
create index if not exists maintenance_user_idx on public.maintenance_schedules (user_id);
create trigger maintenance_updated_at before update on public.maintenance_schedules
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Repair cases (issue tracking + repair verification)
-- ---------------------------------------------------------------------
create table if not exists public.repair_cases (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  vehicle_id          uuid not null references public.vehicles(id) on delete cascade,
  title               text not null check (char_length(title) between 1 and 200),
  description         text check (char_length(description) <= 4000),
  source_type         text not null default 'manual' check (source_type in ('manual','damage_inspection','diagnostic_report','assistant')),
  source_id           uuid,
  repair_category     text,
  status              text not null default 'open' check (status in ('open','in_repair','resolved','unresolved','needs_verification')),
  mechanic_work       text check (char_length(mechanic_work) <= 4000),
  workshop_name       text check (char_length(workshop_name) <= 120),
  symptom_persists    text check (symptom_persists in ('yes','no','unsure')),
  after_image_paths   text[] not null default '{}',
  verification_notes  text check (char_length(verification_notes) <= 4000),
  verification_ai     jsonb,
  verified_at         timestamptz,
  resolved_at         timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists repair_cases_user_idx on public.repair_cases (user_id, created_at desc);
create index if not exists repair_cases_vehicle_idx on public.repair_cases (vehicle_id, status);
create trigger repair_cases_updated_at before update on public.repair_cases
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- In-app notifications
-- ---------------------------------------------------------------------
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  type        text not null check (type in ('maintenance_upcoming','maintenance_overdue','repair_unresolved','service_followup','system')),
  title       text not null check (char_length(title) <= 200),
  body        text check (char_length(body) <= 1000),
  link        text check (char_length(link) <= 300),
  dedupe_key  text not null,
  read_at     timestamptz,
  created_at  timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- AI usage counter (per-user daily rate limit)
-- ---------------------------------------------------------------------
create table if not exists public.ai_usage (
  user_id  uuid not null references auth.users(id) on delete cascade,
  day      date not null default current_date,
  count    int  not null default 0,
  primary key (user_id, day)
);

-- Atomically consume one AI request. Returns false when the daily limit is reached.
create or replace function public.consume_ai_quota(p_limit int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_count int;
begin
  if v_uid is null then
    return false;
  end if;
  insert into public.ai_usage (user_id, day, count)
  values (v_uid, current_date, 1)
  on conflict (user_id, day) do update
    set count = public.ai_usage.count + 1
  returning count into v_count;

  if v_count > p_limit then
    update public.ai_usage set count = count - 1 where user_id = v_uid and day = current_date;
    return false;
  end if;
  return true;
end;
$$;
revoke all on function public.consume_ai_quota(int) from public, anon;
grant execute on function public.consume_ai_quota(int) to authenticated;
