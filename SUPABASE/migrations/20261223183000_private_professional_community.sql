begin;

create schema if not exists community_private;
revoke all on schema community_private from public;
grant usage on schema community_private to authenticated;

create table public.professional_communities (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  created_at timestamptz not null default now()
);
create table public.community_members (
  community_id uuid not null references public.professional_communities(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (community_id, student_id)
);
create index community_members_student_idx on public.community_members(student_id);
create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.professional_communities(id) on delete cascade,
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_label text not null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  image_path text,
  created_at timestamptz not null default now()
);
create index community_posts_feed_idx on public.community_posts(community_id, created_at desc, id desc);
create table public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_label text not null,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index community_comments_post_idx on public.community_comments(post_id, created_at);
create table public.community_likes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (post_id, user_id)
);
create table public.community_reports (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  created_at timestamptz not null default now(),
  primary key (post_id, reporter_id)
);
create table public.community_blocks (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  check (user_id <> blocked_id),
  primary key (user_id, blocked_id)
);

-- These helpers bypass recursive RLS only for narrowly scoped membership checks.
create function community_private.owns(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.professional_communities where id = c and owner_id = auth.uid()
  )
$$;
create function community_private.can_read(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select community_private.owns(c) or (auth.uid() is not null and exists (
    select 1 from public.community_members m join public.students s on s.id = m.student_id
    join public.professional_communities pc on pc.id = m.community_id
    where m.community_id = c and s.auth_user_id = auth.uid() and s.coach_id = pc.owner_id
  ))
$$;
create function community_private.valid_member(c uuid, s_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select community_private.owns(c) and exists (
    select 1 from public.students s join public.professional_communities pc on pc.owner_id = s.coach_id
    where pc.id = c and s.id = s_id
  )
$$;
create function community_private.post_access(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.community_posts where id = p and community_private.can_read(community_id))
$$;
create function community_private.post_owner(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.community_posts where id = p and community_private.owns(community_id))
$$;
create function community_private.visible_author(a uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.community_blocks where user_id = auth.uid() and blocked_id = a)
$$;
create function community_private.set_author() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  new.author_id := auth.uid();
  select s.name into new.author_label from public.students s
    where s.auth_user_id = auth.uid()
      and s.coach_id = (select pc.owner_id from public.professional_communities pc
        where pc.id = case when tg_table_name = 'community_posts' then (to_jsonb(new)->>'community_id')::uuid
          else (select community_id from public.community_posts where id = (to_jsonb(new)->>'post_id')::uuid) end)
    limit 1;
  if community_private.owns(case when tg_table_name = 'community_posts' then (to_jsonb(new)->>'community_id')::uuid
    else (select community_id from public.community_posts where id = (to_jsonb(new)->>'post_id')::uuid) end) then
    new.author_label := 'Profissional';
  end if;
  new.author_label := coalesce(nullif(btrim(new.author_label), ''), 'Participante');
  return new;
end
$$;
create trigger community_post_author before insert on public.community_posts
  for each row execute function community_private.set_author();
create trigger community_comment_author before insert on public.community_comments
  for each row execute function community_private.set_author();

alter table public.professional_communities enable row level security;
alter table public.community_members enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_likes enable row level security;
alter table public.community_reports enable row level security;
alter table public.community_blocks enable row level security;
revoke all on public.professional_communities, public.community_members, public.community_posts,
  public.community_comments, public.community_likes, public.community_reports, public.community_blocks from anon, authenticated;
grant select, insert, delete on public.professional_communities, public.community_members,
  public.community_posts, public.community_comments, public.community_likes, public.community_reports, public.community_blocks to authenticated;
revoke all on all functions in schema community_private from public, anon;
grant execute on function community_private.owns(uuid), community_private.can_read(uuid),
  community_private.valid_member(uuid, uuid), community_private.post_access(uuid),
  community_private.post_owner(uuid), community_private.visible_author(uuid) to authenticated;

create policy community_read on public.professional_communities for select to authenticated using (owner_id = auth.uid() or community_private.can_read(id));
create policy community_create on public.professional_communities for insert to authenticated with check (
  owner_id = auth.uid() and exists (select 1 from public.students s where s.coach_id = auth.uid())
);
create policy member_read on public.community_members for select to authenticated using (community_private.owns(community_id));
create policy member_add on public.community_members for insert to authenticated with check (community_private.valid_member(community_id, student_id));
create policy member_remove on public.community_members for delete to authenticated using (community_private.owns(community_id));
create policy post_read on public.community_posts for select to authenticated using (
  community_private.can_read(community_id) and community_private.visible_author(author_id)
);
create policy post_add on public.community_posts for insert to authenticated with check (
  author_id = auth.uid() and community_private.can_read(community_id)
  and (image_path is null or image_path like community_id::text || '/' || auth.uid()::text || '/%')
);
create policy post_remove on public.community_posts for delete to authenticated using (
  community_private.owns(community_id) or (author_id = auth.uid() and community_private.can_read(community_id))
);
create policy comment_read on public.community_comments for select to authenticated using (
  community_private.post_access(post_id) and community_private.visible_author(author_id)
);
create policy comment_add on public.community_comments for insert to authenticated with check (
  author_id = auth.uid() and community_private.post_access(post_id)
);
create policy comment_remove on public.community_comments for delete to authenticated using (
  community_private.post_owner(post_id) or (author_id = auth.uid() and community_private.post_access(post_id))
);
create policy like_read on public.community_likes for select to authenticated using (community_private.post_access(post_id));
create policy like_add on public.community_likes for insert to authenticated with check (
  user_id = auth.uid() and community_private.post_access(post_id)
);
create policy like_remove on public.community_likes for delete to authenticated using (user_id = auth.uid());
create policy report_read on public.community_reports for select to authenticated using (community_private.post_owner(post_id) or reporter_id = auth.uid());
create policy report_add on public.community_reports for insert to authenticated with check (
  reporter_id = auth.uid() and community_private.post_access(post_id)
);
create policy block_read on public.community_blocks for select to authenticated using (user_id = auth.uid());
create policy block_add on public.community_blocks for insert to authenticated with check (user_id = auth.uid());
create policy block_remove on public.community_blocks for delete to authenticated using (user_id = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-photos', 'community-photos', false, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy community_photo_read on storage.objects for select to authenticated using (
  bucket_id = 'community-photos' and exists (
    select 1 from public.professional_communities c
    where c.id::text = (storage.foldername(objects.name))[1] and community_private.can_read(c.id)
  )
);
create policy community_photo_add on storage.objects for insert to authenticated with check (
  bucket_id = 'community-photos' and (storage.foldername(objects.name))[2] = auth.uid()::text and exists (
    select 1 from public.professional_communities c
    where c.id::text = (storage.foldername(objects.name))[1] and community_private.can_read(c.id)
  )
);
create policy community_photo_remove on storage.objects for delete to authenticated using (
  bucket_id = 'community-photos' and ((storage.foldername(objects.name))[2] = auth.uid()::text or exists (
    select 1 from public.professional_communities c
    where c.id::text = (storage.foldername(objects.name))[1] and community_private.owns(c.id)
  ))
);
-- Only feed changes are broadcast; comments and likes are fetched on demand.
alter publication supabase_realtime add table public.community_posts;
commit;
