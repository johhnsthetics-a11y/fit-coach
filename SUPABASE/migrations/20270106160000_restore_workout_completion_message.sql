begin;
set local lock_timeout = '2s';
set local statement_timeout = '30s';

alter table public.messages add column if not exists message_kind text not null default 'chat';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'messages_message_kind_check'
    and conrelid = 'public.messages'::regclass) then
    alter table public.messages add constraint messages_message_kind_check
      check (message_kind in ('chat', 'workout_completion'));
  end if;
end $$;

create or replace function public.set_student_workout_message_kind() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.message_kind := case when pg_catalog.current_setting('coachfit.workout_completion_event', true) = 'true'
    then 'workout_completion' else 'chat' end;
  return new;
end $$;
revoke all on function public.set_student_workout_message_kind() from public, anon, authenticated;
drop trigger if exists messages_set_workout_kind_before_insert on public.messages;
create trigger messages_set_workout_kind_before_insert before insert on public.messages
  for each row execute function public.set_student_workout_message_kind();

-- The workout log already generates its own notification; avoid a second chat alert.
create or replace function public.handle_student_message_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.message_kind is distinct from 'workout_completion' then
    perform public.notify_professional_on_student_message(new);
  end if;
  return new;
end $$;
revoke all on function public.handle_student_message_notification() from public, anon, authenticated;

create or replace function public.submit_student_workout_completion_message(
  invite_code text, message_body text, client_message_id uuid default null
) returns public.messages language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.set_config('coachfit.workout_completion_event', 'true', true);
  return public.submit_student_message(invite_code, message_body, null, null, null, client_message_id);
end $$;
revoke all on function public.submit_student_workout_completion_message(text, text, uuid) from public;
grant execute on function public.submit_student_workout_completion_message(text, text, uuid) to anon, authenticated;
commit;
