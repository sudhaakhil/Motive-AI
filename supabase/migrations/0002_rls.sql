-- =====================================================================
-- Motive AI — 0002: Row Level Security
-- Every user can only read/write rows where user_id = auth.uid().
-- Child rows must also point at a vehicle the same user owns.
-- =====================================================================

-- Helper: does the current user own this vehicle?
create or replace function public.owns_vehicle(p_vehicle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.vehicles v
    where v.id = p_vehicle_id and v.user_id = auth.uid()
  );
$$;
revoke all on function public.owns_vehicle(uuid) from public, anon;
grant execute on function public.owns_vehicle(uuid) to authenticated;

alter table public.vehicle_makes          enable row level security;
alter table public.vehicle_models         enable row level security;
alter table public.profiles               enable row level security;
alter table public.vehicles               enable row level security;
alter table public.odometer_logs          enable row level security;
alter table public.damage_inspections     enable row level security;
alter table public.diagnostic_reports     enable row level security;
alter table public.ai_conversations       enable row level security;
alter table public.ai_messages            enable row level security;
alter table public.service_records        enable row level security;
alter table public.maintenance_schedules  enable row level security;
alter table public.repair_cases           enable row level security;
alter table public.notifications          enable row level security;
alter table public.ai_usage               enable row level security;

-- Catalog: anyone signed in can read; only the service role writes.
create policy "catalog makes readable" on public.vehicle_makes
  for select to authenticated using (true);
create policy "catalog models readable" on public.vehicle_models
  for select to authenticated using (true);

-- Profiles
create policy "profile select own" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "profile insert own" on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy "profile update own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and (active_vehicle_id is null or public.owns_vehicle(active_vehicle_id)));

-- Vehicles
create policy "vehicles select own" on public.vehicles
  for select to authenticated using (user_id = auth.uid());
create policy "vehicles insert own" on public.vehicles
  for insert to authenticated with check (user_id = auth.uid());
create policy "vehicles update own" on public.vehicles
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "vehicles delete own" on public.vehicles
  for delete to authenticated using (user_id = auth.uid());

-- Generic policies for vehicle-linked tables
do $$
declare
  t text;
begin
  foreach t in array array[
    'odometer_logs','damage_inspections','diagnostic_reports',
    'service_records','maintenance_schedules','repair_cases'
  ]
  loop
    execute format('create policy "%1$s select own" on public.%1$I for select to authenticated using (user_id = auth.uid());', t);
    execute format('create policy "%1$s insert own" on public.%1$I for insert to authenticated with check (user_id = auth.uid() and public.owns_vehicle(vehicle_id));', t);
    execute format('create policy "%1$s update own" on public.%1$I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.owns_vehicle(vehicle_id));', t);
    execute format('create policy "%1$s delete own" on public.%1$I for delete to authenticated using (user_id = auth.uid());', t);
  end loop;
end $$;

-- Conversations (vehicle is optional)
create policy "conversations select own" on public.ai_conversations
  for select to authenticated using (user_id = auth.uid());
create policy "conversations insert own" on public.ai_conversations
  for insert to authenticated
  with check (user_id = auth.uid() and (vehicle_id is null or public.owns_vehicle(vehicle_id)));
create policy "conversations update own" on public.ai_conversations
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and (vehicle_id is null or public.owns_vehicle(vehicle_id)));
create policy "conversations delete own" on public.ai_conversations
  for delete to authenticated using (user_id = auth.uid());

-- Messages: must belong to one of the user's conversations
create policy "messages select own" on public.ai_messages
  for select to authenticated using (user_id = auth.uid());
create policy "messages insert own" on public.ai_messages
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.user_id = auth.uid())
  );
create policy "messages delete own" on public.ai_messages
  for delete to authenticated using (user_id = auth.uid());

-- Notifications: users read / mark read / delete their own; inserts by owner
-- (in-app generator running with the user's session) or by the service role (cron).
create policy "notifications select own" on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy "notifications insert own" on public.notifications
  for insert to authenticated with check (user_id = auth.uid());
create policy "notifications update own" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications delete own" on public.notifications
  for delete to authenticated using (user_id = auth.uid());

-- AI usage: read own only (writes go through consume_ai_quota)
create policy "ai usage select own" on public.ai_usage
  for select to authenticated using (user_id = auth.uid());
