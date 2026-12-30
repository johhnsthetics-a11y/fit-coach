begin;

-- Supabase default grants can include explicit anonymous execution.
revoke all on function public.community_reply_notifications(uuid),
  public.community_read_reply_notifications(uuid), public.community_reply_preference(boolean)
  from public, anon;
grant execute on function public.community_reply_notifications(uuid),
  public.community_read_reply_notifications(uuid), public.community_reply_preference(boolean)
  to authenticated;

-- Support cascading deletes without scanning the inbox.
create index if not exists community_reply_inbox_community_idx on public.community_reply_inbox(community_id);
create index if not exists community_reply_inbox_post_idx on public.community_reply_inbox(post_id);
commit;
