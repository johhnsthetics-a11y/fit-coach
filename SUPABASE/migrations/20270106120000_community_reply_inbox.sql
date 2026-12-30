begin;

create table public.community_reply_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true
);
create table public.community_reply_inbox (
  comment_id uuid primary key references public.community_comments(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  community_id uuid not null references public.professional_communities(id) on delete cascade,
  post_id uuid not null references public.community_posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index community_reply_inbox_recipient_idx on public.community_reply_inbox(recipient_id, created_at desc);
alter table public.community_reply_preferences enable row level security;
alter table public.community_reply_inbox enable row level security;
revoke all on public.community_reply_preferences, public.community_reply_inbox from anon, authenticated;
grant select, insert, update on public.community_reply_preferences to authenticated;
create policy reply_preferences_own on public.community_reply_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create function community_private.notify_reply() returns trigger
language plpgsql security definer set search_path = '' as $$
declare recipient uuid; c uuid;
begin
  select p.community_id, case when new.parent_id is null then p.author_id else
    (select x.author_id from public.community_comments x where x.id = new.parent_id and x.post_id = new.post_id) end
    into c, recipient from public.community_posts p where p.id = new.post_id and p.hidden_at is null;
  if recipient is null or recipient = new.author_id or not community_private.participant(c, recipient)
    or exists (select 1 from public.community_reply_preferences where user_id = recipient and not enabled)
  then return new; end if;
  insert into public.community_reply_inbox(comment_id, recipient_id, community_id, post_id)
    values (new.id, recipient, c, new.post_id) on conflict do nothing;
  return new;
end $$;
revoke all on function community_private.notify_reply() from public;
create trigger community_reply_inbox_insert after insert on public.community_comments
  for each row execute function community_private.notify_reply();

create function public.community_reply_notifications(p_community uuid)
returns table(comment_id uuid, post_id uuid, created_at timestamptz, read_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not community_private.can_read(p_community) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  return query select i.comment_id, i.post_id, i.created_at, i.read_at
    from public.community_reply_inbox i join public.community_posts p on p.id = i.post_id
    where i.recipient_id = auth.uid() and i.community_id = p_community and p.hidden_at is null
    order by i.created_at desc limit 30;
end $$;
create function public.community_read_reply_notifications(p_community uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not community_private.can_read(p_community) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  update public.community_reply_inbox set read_at = now()
    where recipient_id = auth.uid() and community_id = p_community and read_at is null;
end $$;
revoke all on function public.community_reply_notifications(uuid), public.community_read_reply_notifications(uuid) from public;
grant execute on function public.community_reply_notifications(uuid), public.community_read_reply_notifications(uuid) to authenticated;
create function public.community_reply_preference(p_enabled boolean default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare result boolean;
begin
  if auth.uid() is null then raise exception 'Not authorized' using errcode = '42501'; end if;
  if p_enabled is not null then
    insert into public.community_reply_preferences(user_id, enabled) values (auth.uid(), p_enabled)
      on conflict (user_id) do update set enabled = excluded.enabled;
  end if;
  select enabled into result from public.community_reply_preferences where user_id = auth.uid();
  return coalesce(result, true);
end $$;
revoke all on function public.community_reply_preference(boolean) from public;
grant execute on function public.community_reply_preference(boolean) to authenticated;
commit;
