begin;

-- Support today's entries and undo without scanning other students' history.
create index if not exists student_water_entries_day_idx
  on public.student_water_entries(student_id, water_day, created_at desc, id desc);
create index if not exists community_posts_pinned_feed_idx
  on public.community_posts(community_id, pinned_at desc nulls last, created_at desc, id desc);

create or replace function public.professional_activity_summaries() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(student_id::text, events), '{}'::jsonb) from (
    select a.student_id, jsonb_agg(jsonb_build_object(
      'id', a.kind || ':' || a.award_day::text || ':' || a.slot::text,
      'kind', a.kind, 'at', a.awarded_at, 'xp', a.xp) order by a.awarded_at desc) as events
    from public.student_activity_awards a join public.students s on s.id = a.student_id
    where s.coach_id = auth.uid() and a.active group by a.student_id
  ) scoped;
$$;

create or replace function public.community_social_ranking(p_community uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  -- The base function checks membership before returning any student IDs.
  with base as materialized (
    select value as row from jsonb_array_elements(public.community_base_ranking(p_community))
  ), bonuses as (
    select a.student_id, sum(a.xp) as xp,
      coalesce(sum(a.xp) filter (where a.award_day >= date_trunc('week', now() at time zone 'America/Sao_Paulo')::date), 0) as week_xp,
      coalesce(sum(a.xp) filter (where a.award_day >= date_trunc('month', now() at time zone 'America/Sao_Paulo')::date), 0) as month_xp
    from public.student_activity_awards a join base b on a.student_id = (b.row->>'id')::uuid
    where a.active group by a.student_id
  ), merged as (
    select b.row || jsonb_build_object('xp', (b.row->>'xp')::bigint + coalesce(a.xp, 0),
      'weekXp', (b.row->>'weekXp')::bigint + coalesce(a.week_xp, 0),
      'monthXp', (b.row->>'monthXp')::bigint + coalesce(a.month_xp, 0)) as item
    from base b left join bonuses a on a.student_id = (b.row->>'id')::uuid
  )
  select coalesce(jsonb_agg(item order by (item->>'xp')::bigint desc, item->>'name'), '[]'::jsonb)
    into result from merged;
  return result;
end $$;
commit;
