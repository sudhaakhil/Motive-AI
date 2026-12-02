-- Grant only the operations the app uses. Existing row policies enforce ownership.
alter policy "profile insert own" on public.profiles
  with check (
    id = (select auth.uid())
    and (active_vehicle_id is null or public.owns_vehicle(active_vehicle_id))
  );

grant select on
  public.vehicle_makes,
  public.vehicle_models,
  public.ai_usage
to authenticated;

grant select, insert on
  public.odometer_logs,
  public.ai_messages
to authenticated;

grant select, insert, update on public.profiles to authenticated;

grant select, insert, delete on public.service_records to authenticated;

grant select, insert, update, delete on
  public.vehicles,
  public.damage_inspections,
  public.diagnostic_reports,
  public.ai_conversations,
  public.maintenance_schedules,
  public.repair_cases,
  public.notifications
to authenticated;
