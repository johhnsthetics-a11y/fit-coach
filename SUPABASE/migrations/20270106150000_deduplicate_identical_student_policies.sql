begin;
set local lock_timeout = '2s';
set local statement_timeout = '30s';

-- Remove only named, proven-identical duplicates. Never merge different rules.
do $$
declare pair record;
begin
  for pair in
    select a.policyname as keep_name, b.policyname as duplicate_name
    from pg_policies a join pg_policies b
      on a.schemaname = b.schemaname and a.tablename = b.tablename
      and a.cmd = b.cmd and a.permissive = b.permissive and a.roles = b.roles
      and a.qual is not distinct from b.qual and a.with_check is not distinct from b.with_check
    where a.schemaname = 'public' and a.tablename = 'students' and a.permissive = 'PERMISSIVE'
      and (a.policyname, b.policyname) in (
        ('coach_students_select','coach_students_select_guard'),
        ('coach_students_insert','coach_students_insert_guard'),
        ('coach_students_update','coach_students_update_guard'),
        ('coach_students_delete','coach_students_delete_guard')
      )
  loop
    execute format('drop policy %I on public.students', pair.duplicate_name);
  end loop;
end $$;
commit;
