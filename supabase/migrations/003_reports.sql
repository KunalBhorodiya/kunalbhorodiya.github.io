-- Calendar ranges include both dates in India.
create function public.portfolio_report(first_day date,last_day date,grain text)
returns jsonb language plpgsql stable set search_path=public,pg_temp set timezone='Asia/Kolkata' as $$
declare
  lo timestamptz := first_day;
  hi timestamptz := last_day+1;
  result jsonb;
begin
  if not public.is_admin() or grain not in ('day','week','month','year') or last_day<first_day then
    raise exception 'Invalid report or access denied';
  end if;
  with pages as (
    select p.*,s.visitor,s.device,s.browser,s.os,s.country,s.source
    from page_views p join sessions s on s.id=p.visit where p.created_at>=lo and p.created_at<hi
  ), events as (
    select e.*,s.visitor,s.source,s.device,s.id visit
    from analytics_events e join page_views p on p.id=e.page join sessions s on s.id=p.visit
    where e.created_at>=lo and e.created_at<hi
  ), visits as (
    select visit,visitor,sum(seconds) duration,max(depth) scroll,
      (array_agg(path order by created_at))[1] entry,(array_agg(path order by created_at desc))[1] exit
    from pages group by visit,visitor
  ), people as (
    select v.visitor,min(s.started)<lo or count(distinct s.id)>1 returning_visit
    from (select distinct visitor from visits) v join sessions s on s.visitor=v.visitor where s.started<hi group by v.visitor
  ), traffic as (
    select date_trunc(grain,created_at)::date period,count(*) views,count(distinct visit) visits,
      count(distinct visitor) visitors,count(distinct visitor) filter(where returning_visit) returning_visitors
    from pages join people using(visitor) group by 1
  ), clicks as (
    select date_trunc(grain,created_at)::date period,count(*) filter(where kind='resume_download') downloads,
      count(*) filter(where kind='social') social from events group by 1
  ), dimensions as (
    select d.label,d.val,count(distinct visit) visits,count(distinct visitor) visitors,count(*) views
    from pages cross join lateral (values ('Device',device),('Browser',browser),('OS',os),
      ('Country',coalesce(country,'Unknown')),('Source',source),('Page',path),
      ('Hour',to_char(created_at,'HH24')),('Weekday',to_char(created_at,'Dy'))) d(label,val) group by 1,2
    union all
    select d.label,d.val,count(*),count(distinct visitor),null from visits
      cross join lateral (values ('Entry',entry),('Exit',exit)) d(label,val) group by 1,2
  ), views as (
    select project,count(*) views,sum(seconds) seconds from pages where project is not null group by 1
  ), actions as (
    select target project,count(*) filter(where kind='impression') impressions,count(*) filter(where kind='click') clicks,
      count(distinct page) filter(where kind='click') engaged,
      count(*) filter(where kind='play') plays,count(*) filter(where kind='complete') completions,
      count(*) filter(where kind='repository') github,count(*) filter(where kind='demo') demos,
      count(*) filter(where kind='external') links
    from events where kind in ('impression','click','play','complete','repository','demo','external') group by 1
  ), ranking as (
    select project,coalesce(p.document->>'title',project) title,coalesce(views,0) views,coalesce(seconds,0) seconds,
      coalesce(impressions,0) impressions,coalesce(clicks,0) clicks,coalesce(plays,0) plays,
      coalesce(completions,0) completions,coalesce(github,0) github,coalesce(demos,0) demos,coalesce(links,0) links,
      round(100.0*engaged/nullif(impressions,0),1) engagement
    from (select slug project from projects where published union select project from views union select project from actions) ids
    left join views using(project) left join actions using(project) left join projects p on p.slug=ids.project
  ), networks as (
    select target,count(*) clicks,count(distinct visitor) visitors from events where kind='social' group by 1
  ), summary as (
    select count(*) visits,count(distinct visitor) visitors,round(avg(duration),1) duration,round(avg(scroll),1) depth,
      (select count(*) from people where returning_visit) returning_visitors,
      (select count(*) from pages) views,(select count(*) from pages where project is not null) projects,
      (select count(*) from contact_messages where created_at>=lo and created_at<hi) inquiries,
      (select count(*) from sessions where last_seen>now()-interval '5 minutes') active_sessions,
      (select count(distinct visitor) from sessions where last_seen>now()-interval '5 minutes') active,
      (select count(*) from events where kind='resume_view') previews,
      (select count(*) from events where kind='resume_download') downloads,
      (select count(distinct visitor) from events where kind='resume_download') downloaders,
      (select count(*) from events where kind='social') social,
      (select count(distinct visitor) from events where kind='social') unique_social,
      (select count(*) from events where (kind='social' and target='GitHub') or kind='repository') github,
      (select count(*) from events where kind='social' and target='LinkedIn') linkedin
    from visits
  )
  select jsonb_build_object(
    'summary',(select to_jsonb(summary) from summary),
    'traffic',coalesce((select jsonb_agg(t order by period) from (
      select day::date period,coalesce(views,0) views,coalesce(visits,0) visits,coalesce(visitors,0) visitors,
        coalesce(returning_visitors,0) returning_visitors,coalesce(downloads,0) downloads,coalesce(social,0) social
      from generate_series(date_trunc(grain,lo),hi-interval '1 day',('1 '||grain)::interval) day
      left join traffic on traffic.period=day::date left join clicks on clicks.period=day::date
    ) t),'[]'),
    'dimensions',coalesce((select jsonb_agg(dimensions order by visits desc) from dimensions),'[]'),
    'projects',coalesce((select jsonb_agg(ranking order by views desc,title) from ranking),'[]'),
    'networks',coalesce((select jsonb_agg(networks order by clicks desc) from networks),'[]')
  ) into result;
  return result;
end $$;

create function public.visitor_totals()
returns jsonb language sql stable set timezone='Asia/Kolkata' set search_path=public,pg_temp as $$
  with periods as (
    select label,days,offset_days from (values ('today',1,0),('yesterday',1,1),('week',7,0),('month',30,0)) t(label,days,offset_days)
  ), totals as (
    select label,count(distinct visitor) filter(where started>=current_date+1-offset_days-days) as current_count,
      count(distinct visitor) filter(where started<current_date+1-offset_days-days) as previous_count
    from periods left join sessions on started>=current_date+1-offset_days-2*days and started<current_date+1-offset_days
    where public.is_admin() group by 1
  )
  select jsonb_object_agg(label,jsonb_build_array(current_count,previous_count)) from totals
$$;
revoke all on function public.portfolio_report(date,date,text),public.visitor_totals() from public,anon;
grant execute on function public.portfolio_report(date,date,text),public.visitor_totals() to authenticated;
