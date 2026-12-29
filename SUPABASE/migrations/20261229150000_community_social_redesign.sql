-- Additive only. Review and apply after validating against the target project.
begin;

alter table public.community_posts add column if not exists pinned_at timestamptz;
alter table public.community_posts add column if not exists hidden_at timestamptz;
alter table public.community_comments add column if not exists parent_id uuid references public.community_comments(id) on delete cascade;
create index if not exists community_comments_parent_idx on public.community_comments(parent_id);

create table if not exists public.community_comment_likes (
  comment_id uuid not null references public.community_comments(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (comment_id, user_id)
);
create table if not exists public.community_suspensions (
  community_id uuid not null references public.professional_communities(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  primary key (community_id, student_id)
);
create table if not exists public.community_ranking_preferences (
  community_id uuid not null references public.professional_communities(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  visible boolean not null default true,
  primary key (community_id, student_id)
);
alter table public.community_comment_likes enable row level security;
alter table public.community_suspensions enable row level security;
alter table public.community_ranking_preferences enable row level security;
revoke all on public.community_comment_likes, public.community_suspensions, public.community_ranking_preferences from anon, authenticated;
grant select, insert, delete on public.community_comment_likes to authenticated;
grant select on public.community_suspensions to authenticated;
create policy suspension_read on public.community_suspensions for select to authenticated using (community_private.owns(community_id));

create or replace function community_private.can_read(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select community_private.owns(c) or (auth.uid() is not null and exists (
    select 1 from public.community_members m join public.students s on s.id = m.student_id
    join public.professional_communities pc on pc.id = m.community_id
    where m.community_id = c and s.auth_user_id = auth.uid() and s.coach_id = pc.owner_id
      and not exists (select 1 from public.community_suspensions x where x.community_id = c and x.student_id = s.id)
  ))
$$;
create or replace function community_private.post_access(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.community_posts where id = p and community_private.can_read(community_id)
    and (hidden_at is null or community_private.owns(community_id)))
$$;
drop policy if exists post_read on public.community_posts;
create policy post_read on public.community_posts for select to authenticated using (
  community_private.can_read(community_id) and (hidden_at is null or community_private.owns(community_id))
  and community_private.visible_author(author_id)
);

create or replace function community_private.validate_comment_parent() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.parent_id is not null and not exists (
    select 1 from public.community_comments c where c.id = new.parent_id and c.post_id = new.post_id and c.parent_id is null
  ) then raise exception 'Invalid comment parent' using errcode = '22023'; end if;
  return new;
end $$;
create trigger community_comment_parent before insert on public.community_comments
  for each row execute function community_private.validate_comment_parent();
create or replace function community_private.comment_access(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.community_comments where id = c and community_private.post_access(post_id))
$$;
revoke all on function community_private.comment_access(uuid) from public;
grant execute on function community_private.comment_access(uuid) to authenticated;
create policy comment_like_read on public.community_comment_likes for select to authenticated using (community_private.comment_access(comment_id));
create policy comment_like_add on public.community_comment_likes for insert to authenticated with check (
  user_id = auth.uid() and community_private.comment_access(comment_id)
);
create policy comment_like_remove on public.community_comment_likes for delete to authenticated using (user_id = auth.uid());

create or replace function public.community_moderate_post(p_post uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.community_posts%rowtype;
begin
  select * into p from public.community_posts where id = p_post;
  if not found or not community_private.owns(p.community_id) then raise exception 'Not authorized' using errcode = '42501'; end if;
  case p_action
    when 'pin' then update public.community_posts set pinned_at = now() where id = p_post;
    when 'unpin' then update public.community_posts set pinned_at = null where id = p_post;
    when 'hide' then update public.community_posts set hidden_at = now() where id = p_post;
    when 'show' then update public.community_posts set hidden_at = null where id = p_post;
    when 'block' then
      insert into public.community_suspensions(community_id, student_id)
      select p.community_id, s.id from public.students s join public.community_members m on m.student_id = s.id
      where m.community_id = p.community_id and s.auth_user_id = p.author_id
        and s.coach_id = auth.uid() on conflict do nothing;
      if not found then raise exception 'Participant not found' using errcode = '22023'; end if;
    else raise exception 'Invalid action' using errcode = '22023';
  end case;
end $$;

create or replace function public.community_set_ranking_visibility(p_community uuid, p_visible boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare sid uuid;
begin
  select s.id into sid from public.students s join public.community_members m on m.student_id = s.id
  join public.professional_communities c on c.id = m.community_id and c.owner_id = s.coach_id
  where m.community_id = p_community and s.auth_user_id = auth.uid() and community_private.can_read(p_community);
  if sid is null then raise exception 'Not authorized' using errcode = '42501'; end if;
  insert into public.community_ranking_preferences values (p_community, sid, p_visible)
  on conflict (community_id, student_id) do update set visible = excluded.visible;
end $$;

create or replace function public.community_restore_member(p_community uuid, p_student uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not community_private.owns(p_community) then raise exception 'Not authorized' using errcode = '42501'; end if;
  delete from public.community_suspensions where community_id = p_community and student_id = p_student;
end $$;

-- Match the existing workout ledger: one completion token and one workout per product day,
-- 80 XP per completion, 120/300 period bonuses, 60 XP per non-anamnesis questionnaire.
create or replace function public.community_social_ranking(p_community uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not community_private.can_read(p_community) then raise exception 'Not authorized' using errcode = '42501'; end if;
  with members as (
    select s.id, s.name, s.auth_user_id, coalesce(pref.visible, true) as visible
    from public.community_members m join public.students s on s.id = m.student_id
    join public.professional_communities c on c.id = m.community_id and c.owner_id = s.coach_id
    left join public.community_ranking_preferences pref on pref.community_id = c.id and pref.student_id = s.id
    where m.community_id = p_community and (coalesce(pref.visible, true) or s.auth_user_id = auth.uid())
      and not exists (select 1 from public.community_suspensions x where x.community_id = c.id and x.student_id = s.id)
  ), raw_logs as (
    select w.id, w.student_id, w.completed_at,
      (w.completed_at at time zone 'America/Sao_Paulo')::date as day,
      coalesce(nullif(substring(w.notes from $re$\[coachfitpro-completion:([^]]+)\]$re$), ''), w.id::text) as token,
      coalesce(w.workout_id::text, nullif(lower(regexp_replace(trim(w.title), $re$\s+$re$, ' ', 'g')), '')) as workout
    from public.workout_logs w join members m on m.id = w.student_id
    where w.completed_at is not null and coalesce(w.notes, '') !~ $re$\[coachfitpro-ended-early:[^]]+\]$re$
  ), token_logs as (
    select *, row_number() over (partition by student_id, token order by completed_at, id) as token_n from raw_logs
  ), day_logs as (
    select *, row_number() over (partition by student_id, day, coalesce(workout, id::text) order by completed_at, id) as day_n
    from token_logs where token_n = 1
  ), eligible as (
    select *, row_number() over (partition by student_id, date_trunc('week', day::timestamp) order by completed_at, id) as week_n,
      row_number() over (partition by student_id, date_trunc('month', day::timestamp) order by completed_at, id) as month_n
    from day_logs where day_n = 1
  ), events as (
    select student_id, day, 80 + case when week_n = 3 then 120 else 0 end + case when month_n = 12 then 300 else 0 end as xp from eligible
    union all
    select q.student_id, (q.completed_at at time zone 'America/Sao_Paulo')::date, 60
    from public.nutrition_questionnaire_assignments q join members m on m.id = q.student_id
    where q.status = 'Respondido' and q.completed_at is not null and coalesce(q.question_snapshot->>'questionnaireType', '') <> 'anamnesis'
  ), totals as (
    select student_id, sum(xp) as xp,
      sum(xp) filter (where day >= date_trunc('week', now() at time zone 'America/Sao_Paulo')::date) as week_xp,
      sum(xp) filter (where day >= date_trunc('month', now() at time zone 'America/Sao_Paulo')::date) as month_xp
    from events group by student_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'xp', coalesce(t.xp, 0),
    'weekXp', coalesce(t.week_xp, 0), 'monthXp', coalesce(t.month_xp, 0),
    'is_self', m.auth_user_id = auth.uid(), 'is_hidden', not m.visible)
    order by coalesce(t.xp, 0) desc, m.name, m.id), '[]'::jsonb) into result
  from members m left join totals t on t.student_id = m.id;
  return result;
end $$;

-- Used only by the avatar service to sign photos for authorized community members.
create or replace function public.community_avatar_paths(p_community uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not community_private.can_read(p_community) then raise exception 'Not authorized' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(v), '[]'::jsonb) into result from (
    select jsonb_build_object('userId', s.auth_user_id, 'studentId', s.id, 'name', s.name, 'path', s.avatar_path) as v
    from public.community_members m join public.students s on s.id = m.student_id
    join public.professional_communities c on c.id = m.community_id and c.owner_id = s.coach_id
    where m.community_id = p_community and s.auth_user_id is not null
    union all
    select jsonb_build_object('userId', c.owner_id, 'name', u.name, 'path', cs.profile_avatar_path)
    from public.professional_communities c left join public.coach_settings cs on cs.coach_id = c.owner_id
    left join public.users u on u.id = c.owner_id
    where c.id = p_community
  ) paths;
  return result;
end $$;

revoke all on function public.community_moderate_post(uuid, text), public.community_set_ranking_visibility(uuid, boolean),
  public.community_restore_member(uuid, uuid), public.community_social_ranking(uuid), public.community_avatar_paths(uuid) from public, anon;
grant execute on function public.community_moderate_post(uuid, text), public.community_set_ranking_visibility(uuid, boolean),
  public.community_restore_member(uuid, uuid), public.community_social_ranking(uuid), public.community_avatar_paths(uuid) to authenticated;
commit;
