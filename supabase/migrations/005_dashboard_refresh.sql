-- PostgREST requires a filter even when a table has only one row.
create or replace function public.invalidate_report()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  update public.site_settings set changed_at=clock_timestamp() where id is true;
  return null;
end $$;
revoke all on function public.invalidate_report() from public,anon,authenticated;
