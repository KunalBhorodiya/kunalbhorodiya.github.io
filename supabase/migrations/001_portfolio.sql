begin;
create table public.admin_users (user_id uuid primary key references auth.users on delete cascade);
create function public.is_admin() returns boolean stable language sql security definer set search_path = '' as $$
  select exists(select from public.admin_users where user_id = auth.uid())
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create table public.projects (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug)<=100),
  document jsonb not null check (jsonb_typeof(document)='object' and document ?& array['title','slug','description','categories','technologies','order','body'] and document->>'slug'=slug and length(document->>'title')>0),
  published boolean not null default false,
  updated_at timestamptz not null default now()
);
create table public.project_media (
  path text primary key,
  project text not null references public.projects on delete cascade deferrable initially deferred
);
create index media_project on public.project_media(project);
create table public.visitors (id uuid primary key, first_seen timestamptz not null default now());
create table public.sessions (
  id uuid primary key, visitor uuid not null references public.visitors on delete cascade,
  started timestamptz not null default now(), last_seen timestamptz not null default now(),
  device text not null, browser text not null, os text not null, country text, source text not null
);
create index visits_dates on public.sessions(started,visitor);
create index visits_active on public.sessions(last_seen);
create index visitor_history on public.sessions(visitor, started);
create table public.page_views (
  id uuid primary key, visit uuid not null references public.sessions on delete cascade,
  created_at timestamptz not null default now(), path text not null, project text,
  seconds integer not null default 0 check(seconds between 0 and 86400),
  depth smallint not null default 0 check(depth between 0 and 100)
);
create index pages_dates on public.page_views(created_at);
create index pages_session on public.page_views(visit,created_at);
create table public.analytics_events (
  id uuid primary key, page uuid not null references public.page_views on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null check(kind in ('impression','click','play','complete','repository','demo','external','resume_view','resume_download','social','contact')),
  target text not null
);
create index events_dates on public.analytics_events(created_at,kind);
create index events_page on public.analytics_events(page);
create unique index once_per_page on public.analytics_events(page, kind, target)
  where kind in ('impression','complete');
create view public.resume_events with (security_invoker=true) as
  select * from public.analytics_events where kind in ('resume_view','resume_download');
create view public.social_clicks with (security_invoker=true) as
  select * from public.analytics_events where kind='social';
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
  name text not null check(length(trim(name)) between 1 and 100),
  email text not null check(length(email)<=254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  company text not null default '' check(length(company)<=120),
  subject text not null check(length(trim(subject)) between 1 and 160),
  message text not null check(length(trim(message)) between 10 and 4000),
  is_read boolean not null default false, starred boolean not null default false, archived boolean not null default false
);
create index inbox_dates on public.contact_messages(archived,created_at desc);
create index inquiry_dates on public.contact_messages(created_at);
create table public.site_settings (
  id boolean primary key default true check(id),
  tracking boolean not null default true, contact boolean not null default true,
  changed_at timestamptz default now()
);
insert into public.site_settings default values;
create table public.request_limits (
  token text primary key, expires timestamptz not null, hits integer not null
);
create index limits_expiry on public.request_limits(expires);

do $$
declare t text;
begin
  foreach t in array array['admin_users','visitors','sessions','page_views','analytics_events','request_limits','contact_messages','projects','project_media','site_settings'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    if t not in ('request_limits','admin_users') then
      execute format('grant select on public.%I to authenticated',t);
      execute format('create policy admin_read on public.%I for select to authenticated using (public.is_admin())',t);
    end if;
  end loop;
end $$;
revoke all on public.resume_events,public.social_clicks from public,anon,authenticated;
grant select on public.resume_events,public.social_clicks to authenticated;
grant select on public.projects to anon;
create policy published on public.projects for select to anon,authenticated using (published);
grant insert,update,delete on public.projects to authenticated;
create policy manage_projects on public.projects for all to authenticated using(public.is_admin()) with check(public.is_admin());
grant update(is_read,starred,archived),delete on public.contact_messages to authenticated;
create policy inbox_update on public.contact_messages for update to authenticated using(public.is_admin()) with check(public.is_admin());
create policy inbox_delete on public.contact_messages for delete to authenticated using(public.is_admin());
grant update(tracking,contact) on public.site_settings to authenticated;
create policy settings_update on public.site_settings for update to authenticated using(public.is_admin()) with check(public.is_admin());
grant select on public.site_settings to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('portfolio','portfolio',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy manage_uploads on storage.objects for all to authenticated
 using(bucket_id='portfolio' and public.is_admin()) with check(bucket_id='portfolio' and public.is_admin());
create function public.visible_media(filename text) returns boolean stable language sql security definer set search_path='' as $$
  select exists(select from public.project_media m join public.projects p on p.slug=m.project
                where m.path=filename and p.published)
$$;
revoke all on function public.visible_media(text) from public;
grant execute on function public.visible_media(text) to anon,authenticated;
create policy published_files on storage.objects for select to anon,authenticated
 using(bucket_id='portfolio' and public.visible_media(name));

create function public.sync_media() returns trigger language plpgsql security definer set search_path='' as $$
begin
  delete from public.project_media where project=new.slug;
  insert into public.project_media(path,project)
    select distinct substr(item->>'src',8), new.slug from jsonb_array_elements(
      coalesce(new.document->'screenshots','[]') || jsonb_build_array(new.document->'thumbnail')
    ) item where item->>'src' ~ '^/media/[0-9a-f-]{36}[.](jpg|png|webp)$';
  return new;
end $$;
revoke all on function public.sync_media() from public,anon,authenticated;
create function public.stamp_project() returns trigger language plpgsql set search_path='' as $$
begin
  new.updated_at=clock_timestamp();
  return new;
end $$;
revoke all on function public.stamp_project() from public,anon,authenticated;
create trigger stamp_project before update on public.projects for each row execute function public.stamp_project();
create trigger sync_media after insert or update on public.projects for each row execute function public.sync_media();
create function public.invalidate_report() returns trigger language plpgsql security definer set search_path='' as $$
begin
  update public.site_settings set changed_at=clock_timestamp();
  return null;
end $$;
revoke all on function public.invalidate_report() from public,anon,authenticated;
create trigger activity after insert on public.page_views for each row execute function public.invalidate_report();
create trigger clicks after insert on public.analytics_events for each row execute function public.invalidate_report();
create trigger inquiry after insert or update or delete on public.contact_messages for each row execute function public.invalidate_report();
create trigger changes after insert or update or delete on public.projects for each row execute function public.invalidate_report();
do $$ begin
  if exists(select from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.site_settings;
  end if;
end $$;
commit;
