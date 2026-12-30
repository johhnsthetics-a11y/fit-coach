begin;
set local lock_timeout = '2s';
set local statement_timeout = '30s';

-- Only rewrite the exact, uncorrelated ownership predicate. Complex policies,
-- roles, commands and permissive/restrictive modes are intentionally unchanged.
do $$
declare p record; sql text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check from pg_policies
    where schemaname = 'public'
      and tablename in ('students','workouts','workout_logs','workout_sessions','nutrition_plans')
      and (qual is null or qual = '(coach_id = auth.uid())')
      and (with_check is null or with_check = '(coach_id = auth.uid())')
      and (qual is not null or with_check is not null)
  loop
    sql := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    if p.qual is not null then sql := sql || ' using (coach_id = (select auth.uid()))'; end if;
    if p.with_check is not null then sql := sql || ' with check (coach_id = (select auth.uid()))'; end if;
    execute sql;
  end loop;
end $$;

-- Cover selected foreign keys flagged by the advisor; no existing index is removed.
create index if not exists workouts_coach_id_perf_idx on public.workouts(coach_id);
create index if not exists workout_logs_coach_id_perf_idx on public.workout_logs(coach_id);
create index if not exists workout_sessions_workout_id_perf_idx on public.workout_sessions(workout_id);
create index if not exists nutrition_plans_coach_id_perf_idx on public.nutrition_plans(coach_id);
create index if not exists assessments_coach_id_perf_idx on public.assessments(coach_id);
create index if not exists community_posts_author_id_perf_idx on public.community_posts(author_id);
create index if not exists community_comments_author_id_perf_idx on public.community_comments(author_id);
commit;
