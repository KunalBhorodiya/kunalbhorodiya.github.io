-- Only the trusted function can submit batches. Keep the limiter and writes atomic.
create function public.intake(token_hash text, payload jsonb, nation text) returns boolean
language plpgsql security definer set search_path='' as $$
declare
  form jsonb := payload->'contact';
  hits_now int;
  v uuid; s uuid; p uuid;
  prefs public.site_settings;
begin
  select * into prefs from public.site_settings;
  if (form is null and not prefs.tracking) or (form is not null and not prefs.contact) then return false; end if;
  delete from public.request_limits where expires<now();
  insert into public.request_limits values(token_hash,now()+interval '10 minutes',1)
    on conflict(token) do update set hits=request_limits.hits+1 returning hits into hits_now;
  if hits_now > (case when form is null then 100 else 3 end) then return false; end if;
  if form is not null then
    insert into public.contact_messages(id,name,email,company,subject,message)
      values((form->>'id')::uuid,form->>'name',form->>'email',form->>'company',form->>'subject',form->>'message')
      on conflict do nothing;
    return true;
  end if;
  v=(payload->>'visitor')::uuid;
  s=(payload->>'session')::uuid;
  p=(payload->>'page')::uuid;
  insert into public.visitors values(v) on conflict do nothing;
  insert into public.sessions(id,visitor,device,browser,os,country,source)
    values(s,v,payload->>'device',payload->>'browser',payload->>'os',nation,payload->>'source')
    on conflict(id) do update set last_seen=now() where sessions.visitor=v;
  if not found then return false; end if;
  insert into public.page_views(id,visit,path,project,seconds,depth)
    values(p,s,payload->>'path',payload->>'project',(payload->>'seconds')::int,(payload->>'depth')::int)
    on conflict(id) do update set seconds=greatest(page_views.seconds,excluded.seconds),
      depth=greatest(page_views.depth,excluded.depth) where page_views.visit=s;
  if not found then return false; end if;
  insert into public.analytics_events(id,page,kind,target)
    select (e->>'id')::uuid,p,e->>'kind',e->>'target' from jsonb_array_elements(payload->'events') e
    on conflict do nothing;
  return true;
end $$;
revoke all on function public.intake(text,jsonb,text) from public,anon,authenticated;
grant execute on function public.intake(text,jsonb,text) to service_role;
