create function public.resume_history(first_day date,last_day date)
returns table(event_id uuid, happened timestamptz, action text, source text, device text)
language sql stable set search_path=public,pg_temp set timezone='Asia/Kolkata' as $$
  select e.id,e.created_at,e.kind,s.source,s.device from public.resume_events e
  join public.page_views p on p.id=e.page join public.sessions s on s.id=p.visit
  where public.is_admin() and e.created_at>=first_day::timestamptz and e.created_at<(last_day+1)::timestamptz
  order by e.created_at desc,e.id
$$;
revoke all on function public.resume_history(date,date) from public,anon;
grant execute on function public.resume_history(date,date) to authenticated;
