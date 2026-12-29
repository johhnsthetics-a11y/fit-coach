begin;
-- Deleting a comment must not delete replies written by other people.
alter table public.community_comments drop constraint community_comments_parent_id_fkey;
alter table public.community_comments add constraint community_comments_parent_id_fkey
  foreign key (parent_id) references public.community_comments(id) on delete set null;
drop policy if exists comment_remove on public.community_comments;
create policy comment_remove on public.community_comments for delete to authenticated
  using (author_id = auth.uid() and community_private.post_access(post_id));
commit;
