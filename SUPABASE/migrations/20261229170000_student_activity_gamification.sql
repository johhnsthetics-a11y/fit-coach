begin;

create table public.student_activity_awards (
  student_id uuid not null references public.students(id) on delete cascade,
  award_day date not null,
  kind text not null check (kind in ('water', 'community_post', 'community_comment')),
  slot integer not null check (slot between 1 and 2),
  xp integer not null check (xp > 0),
  source_id uuid,
  fingerprint text,
  active boolean not null default true,
  awarded_at timestamptz not null default now(),
  primary key (student_id, award_day, kind, slot),
  unique (kind, source_id)
);
create unique index student_activity_fingerprint_idx on public.student_activity_awards
  (student_id, award_day, kind, fingerprint) where fingerprint is not null;
create table public.student_water_days (
  student_id uuid not null references public.students(id) on delete cascade,
  water_day date not null,
  goal_ml integer not null check (goal_ml between 500 and 10000),
  total_ml integer not null default 0 check (total_ml >= 0 and total_ml <= goal_ml),
  primary key (student_id, water_day)
);
create table public.student_water_entries (
  id uuid primary key,
  student_id uuid not null,
  water_day date not null,
  amount_ml integer not null check (amount_ml > 0 and amount_ml <= 500),
  created_at timestamptz not null default now(),
  reversed boolean not null default false,
  foreign key (student_id, water_day) references public.student_water_days(student_id, water_day) on delete cascade
);
alter table public.student_activity_awards enable row level security;
alter table public.student_water_days enable row level security;
alter table public.student_water_entries enable row level security;
revoke all on public.student_activity_awards, public.student_water_days, public.student_water_entries from public, anon, authenticated;

create or replace function public.student_water_state(p_student uuid, p_action text default 'get', p_amount integer default null, p_request uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d date := (now() at time zone 'America/Sao_Paulo')::date;
  g integer;
  total integer := 0;
  amount integer;
  last_id uuid;
  last_amount integer;
  entries jsonb;
  imported boolean := false;
begin
  select greatest(500, least(10000, coalesce(s.water_goal_ml, 2500)::integer)) into g
  from public.students s where s.id = p_student and s.auth_user_id = auth.uid();
  if g is null then raise exception 'Not authorized' using errcode = '42501'; end if;
  if p_action not in ('get', 'add', 'undo', 'reset', 'import') then raise exception 'Invalid action' using errcode = '22023'; end if;
  if p_action = 'import' then
    if p_amount is null or p_amount not between 1 and 10000 then raise exception 'Invalid water entry' using errcode = '22023'; end if;
    insert into public.student_water_days(student_id, water_day, goal_ml) values (p_student, d, g)
      on conflict do nothing returning true into imported;
  elsif p_action <> 'get' then
    insert into public.student_water_days(student_id, water_day, goal_ml) values (p_student, d, g)
      on conflict do nothing;
  end if;
  select goal_ml, total_ml into g, total from public.student_water_days
    where student_id = p_student and water_day = d for update;
  if not found then
    select greatest(500, least(10000, coalesce(water_goal_ml, 2500)::integer)) into g from public.students where id = p_student;
    total := 0;
  end if;
  if p_action = 'import' and imported then
    total := least(p_amount, g);
    amount := total;
    while amount > 0 loop
      insert into public.student_water_entries(id, student_id, water_day, amount_ml)
        values (gen_random_uuid(), p_student, d, least(500, amount));
      amount := amount - least(500, amount);
    end loop;
  elsif p_action = 'add' then
    if p_amount is null or p_amount not in (250, 350, 500) or p_request is null then
      raise exception 'Invalid water entry' using errcode = '22023';
    end if;
    if not exists (select 1 from public.student_water_entries where id = p_request) then
      amount := least(p_amount, g - total);
      if amount > 0 then
        insert into public.student_water_entries(id, student_id, water_day, amount_ml) values (p_request, p_student, d, amount);
        total := total + amount;
      end if;
    end if;
  elsif p_action = 'undo' then
    select id, amount_ml into last_id, last_amount from public.student_water_entries
    where student_id = p_student and water_day = d and not reversed order by created_at desc, id desc limit 1;
    if last_id is not null then
      update public.student_water_entries set reversed = true where id = last_id;
      total := greatest(0, total - last_amount);
    end if;
  elsif p_action = 'reset' then
    update public.student_water_entries set reversed = true where student_id = p_student and water_day = d and not reversed;
    total := 0;
  end if;
  if p_action <> 'get' then
    update public.student_water_days set total_ml = total where student_id = p_student and water_day = d;
    if total >= g then
      insert into public.student_activity_awards(student_id, award_day, kind, slot, xp)
        values (p_student, d, 'water', 1, 20)
        on conflict (student_id, award_day, kind, slot) do update set active = true;
    else
      update public.student_activity_awards set active = false
        where student_id = p_student and award_day = d and kind = 'water';
    end if;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'amountMl', amount_ml, 'at', created_at)
    order by created_at desc, id desc), '[]'::jsonb) into entries from public.student_water_entries
    where student_id = p_student and water_day = d and not reversed;
  return jsonb_build_object('day', d, 'goalMl', g, 'totalMl', total, 'entries', entries,
    'awarded', exists (select 1 from public.student_activity_awards where student_id = p_student and award_day = d and kind = 'water' and active));
end $$;

create or replace function community_private.award_participation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  sid uuid;
  cid uuid;
  post_author uuid;
  k text;
  d date := (now() at time zone 'America/Sao_Paulo')::date;
  n integer;
  max_n integer;
  fp text;
begin
  if tg_table_name = 'community_posts' then
    cid := new.community_id; k := 'community_post'; max_n := 1;
  else
    select community_id, author_id into cid, post_author from public.community_posts where id = new.post_id;
    if post_author = new.author_id then return new; end if;
    k := 'community_comment'; max_n := 2;
  end if;
  if char_length(regexp_replace(trim(new.body), '[[:space:]]', '', 'g')) < 12 then return new; end if;
  select s.id into sid from public.students s join public.community_members m on m.student_id = s.id
    join public.professional_communities c on c.id = m.community_id and c.owner_id = s.coach_id
    where m.community_id = cid and s.auth_user_id = new.author_id and community_private.can_read(cid) limit 1;
  if sid is null then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(sid::text || ':' || d::text, 0));
  fp := md5(lower(regexp_replace(trim(new.body), '[[:space:]]+', ' ', 'g')));
  if exists (select 1 from public.student_activity_awards where student_id = sid and award_day = d and kind = k and fingerprint = fp) then return new; end if;
  select coalesce(max(slot), 0) + 1 into n from public.student_activity_awards
    where student_id = sid and award_day = d and kind = k;
  if n <= max_n then
    insert into public.student_activity_awards(student_id, award_day, kind, slot, xp, source_id, fingerprint)
    values (sid, d, k, n, 5, new.id, fp) on conflict do nothing;
  end if;
  return new;
end $$;
create trigger community_post_award after insert on public.community_posts
  for each row execute function community_private.award_participation();
create trigger community_comment_award after insert on public.community_comments
  for each row execute function community_private.award_participation();
revoke all on function community_private.award_participation() from public;

create or replace function public.student_activity_summary(p_student uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not exists (select 1 from public.students s where s.id = p_student
    and (s.auth_user_id = auth.uid() or s.coach_id = auth.uid())) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', kind || ':' || award_day::text || ':' || slot::text,
    'kind', kind, 'at', awarded_at, 'xp', xp) order by awarded_at desc), '[]'::jsonb) into result
    from public.student_activity_awards where student_id = p_student and active;
  return result;
end $$;

-- Preserve the existing workout/questionnaire calculation and add server-issued awards.
create or replace function public.professional_activity_summaries() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(s.id::text, public.student_activity_summary(s.id)), '{}'::jsonb)
  from public.students s where s.coach_id = auth.uid();
$$;
revoke all on function public.professional_activity_summaries() from public, anon;
grant execute on function public.professional_activity_summaries() to authenticated;

alter function public.community_social_ranking(uuid) rename to community_base_ranking;
revoke all on function public.community_base_ranking(uuid) from public, anon, authenticated;
create or replace function public.community_social_ranking(p_community uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  with base as (
    select value as row from jsonb_array_elements(public.community_base_ranking(p_community))
  ), bonuses as (
    select student_id, sum(xp) as xp,
      coalesce(sum(xp) filter (where award_day >= date_trunc('week', now() at time zone 'America/Sao_Paulo')::date), 0) as week_xp,
      coalesce(sum(xp) filter (where award_day >= date_trunc('month', now() at time zone 'America/Sao_Paulo')::date), 0) as month_xp
    from public.student_activity_awards where active group by student_id
  ), merged as (
    select row || jsonb_build_object('xp', (row->>'xp')::bigint + coalesce(b.xp, 0),
      'weekXp', (row->>'weekXp')::bigint + coalesce(b.week_xp, 0),
      'monthXp', (row->>'monthXp')::bigint + coalesce(b.month_xp, 0)) as item
    from base left join bonuses b on b.student_id = (row->>'id')::uuid
  )
  select coalesce(jsonb_agg(item order by (item->>'xp')::bigint desc, item->>'name'), '[]'::jsonb) into result from merged;
  return result;
end $$;
revoke all on function public.student_water_state(uuid, text, integer, uuid), public.student_activity_summary(uuid),
  public.community_social_ranking(uuid) from public, anon;
grant execute on function public.student_water_state(uuid, text, integer, uuid), public.student_activity_summary(uuid),
  public.community_social_ranking(uuid) to authenticated;
commit;
