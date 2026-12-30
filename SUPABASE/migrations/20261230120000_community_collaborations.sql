-- Additive: invitations never confer access to a community.
begin;

alter table public.community_posts add column mentioned_user_ids uuid[] not null default '{}';
alter table public.community_comments add column mentioned_user_ids uuid[] not null default '{}';

create table public.community_collaborators (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index community_collaborators_user_idx on public.community_collaborators(user_id, status);
alter table public.community_collaborators enable row level security;
revoke all on public.community_collaborators from anon, authenticated;
grant select on public.community_collaborators to authenticated;
create policy collaborator_read on public.community_collaborators for select to authenticated using (
  community_private.post_access(post_id) and (
    status = 'accepted' or user_id = auth.uid() or exists (
      select 1 from public.community_posts p where p.id = post_id and p.author_id = auth.uid()
    )
  )
);

create function community_private.participant(c uuid, u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.professional_communities pc where pc.id = c and (
      pc.owner_id = u or exists (
        select 1 from public.community_members m join public.students s on s.id = m.student_id
        where m.community_id = c and s.auth_user_id = u and s.coach_id = pc.owner_id
          and not exists (select 1 from public.community_suspensions x where x.community_id = c and x.student_id = s.id)
      )
    )
  ) and not exists (
    select 1 from public.community_blocks b where
      (b.user_id = auth.uid() and b.blocked_id = u) or (b.user_id = u and b.blocked_id = auth.uid())
  )
$$;
revoke all on function community_private.participant(uuid, uuid) from public;

create function community_private.validate_mentions() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c uuid; u uuid;
begin
  if tg_table_name = 'community_posts' then c := new.community_id;
  else select community_id into c from public.community_posts where id = new.post_id; end if;
  if cardinality(new.mentioned_user_ids) > 10 then raise exception 'Too many mentions' using errcode = '22023'; end if;
  foreach u in array new.mentioned_user_ids loop
    if u is null or not community_private.participant(c, u) then
      raise exception 'Invalid mention' using errcode = '42501';
    end if;
  end loop;
  return new;
end $$;
create trigger community_post_mentions before insert on public.community_posts
  for each row execute function community_private.validate_mentions();
create trigger community_comment_mentions before insert on public.community_comments
  for each row execute function community_private.validate_mentions();

create function public.community_participants(p_community uuid)
returns table(user_id uuid, name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not community_private.can_read(p_community) then raise exception 'Not authorized' using errcode = '42501'; end if;
  return query
    select pc.owner_id, 'Profissional'::text from public.professional_communities pc
      where pc.id = p_community and community_private.participant(p_community, pc.owner_id)
    union all
    select distinct s.auth_user_id, s.name::text from public.community_members m
      join public.students s on s.id = m.student_id
      where m.community_id = p_community and s.auth_user_id is not null
        and community_private.participant(p_community, s.auth_user_id);
end $$;

create function public.community_publish_collab(p_community uuid, p_body text, p_image text, p_invitees uuid[], p_mentions uuid[] default '{}')
returns uuid language plpgsql security definer set search_path = '' as $$
declare result uuid; u uuid;
begin
  if auth.uid() is null or not community_private.can_read(p_community)
    or not community_private.participant(p_community, auth.uid()) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if p_image is null or split_part(p_image, '/', 1) <> p_community::text
    or split_part(p_image, '/', 2) <> auth.uid()::text
    or coalesce(cardinality(p_invitees), 0) not between 1 and 5 then
    raise exception 'Invalid collaboration' using errcode = '22023';
  end if;
  foreach u in array p_invitees loop
    if u is null or u = auth.uid() or not community_private.participant(p_community, u) then
      raise exception 'Invalid participant' using errcode = '42501';
    end if;
  end loop;
  insert into public.community_posts(community_id, author_id, body, image_path, mentioned_user_ids)
    values (p_community, auth.uid(), btrim(p_body), p_image, p_mentions) returning id into result;
  insert into public.community_collaborators(post_id, user_id)
    select result, x from (select distinct unnest(p_invitees) as x) q;
  return result;
end $$;

create function public.community_collab_inbox(p_community uuid)
returns table(post_id uuid, author_label text, body text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.author_label, p.body from public.community_collaborators c
  join public.community_posts p on p.id = c.post_id
  where p.community_id = p_community and c.user_id = auth.uid() and c.status = 'pending'
    and p.hidden_at is null and community_private.can_read(p_community)
    and community_private.participant(p_community, auth.uid())
$$;

create function public.community_collab_respond(p_post uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  select community_id into c from public.community_posts where id = p_post and hidden_at is null;
  if c is null or auth.uid() is null or not community_private.can_read(c)
    or not community_private.participant(c, auth.uid()) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  update public.community_collaborators set status = case when p_accept then 'accepted' else 'declined' end
    where post_id = p_post and user_id = auth.uid() and status = 'pending';
  if not found then raise exception 'Invitation not found' using errcode = '22023'; end if;
  -- Notify existing feed subscribers without publishing the private invitation table.
  update public.community_posts set body = body where id = p_post;
end $$;

revoke all on function public.community_participants(uuid), public.community_publish_collab(uuid,text,text,uuid[],uuid[]),
  public.community_collab_inbox(uuid), public.community_collab_respond(uuid,boolean) from public, anon;
grant execute on function public.community_participants(uuid), public.community_publish_collab(uuid,text,text,uuid[],uuid[]),
  public.community_collab_inbox(uuid), public.community_collab_respond(uuid,boolean) to authenticated;
commit;
