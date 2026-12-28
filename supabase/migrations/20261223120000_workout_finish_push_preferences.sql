begin;

alter table public.students add column if not exists notify_coach_on_workout_finish boolean not null default true;

create table if not exists public.workout_completion_push_delivery_log (
  workout_log_id uuid primary key references public.workout_logs(id) on delete cascade,
  coach_id uuid not null references public.users(id) on delete cascade,
  status text not null check (status in ('sending', 'sent', 'failed', 'no_devices', 'disabled')),
  attempt_count integer not null default 1 check (attempt_count > 0),
  last_attempt_at timestamptz not null default now(),
  delivered_at timestamptz,
  last_error_code text,
  updated_at timestamptz not null default now()
);
alter table public.workout_completion_push_delivery_log enable row level security;
revoke all on public.workout_completion_push_delivery_log from public, anon, authenticated;
grant all on public.workout_completion_push_delivery_log to service_role;

create or replace function public.claim_workout_completion_push_delivery(p_workout_log_id uuid, p_coach_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_claimed uuid;
begin
  if p_workout_log_id is null or p_coach_id is null then return false; end if;
  insert into public.workout_completion_push_delivery_log (workout_log_id, coach_id, status)
  values (p_workout_log_id, p_coach_id, 'sending')
  on conflict (workout_log_id) do update set
    status = 'sending', attempt_count = public.workout_completion_push_delivery_log.attempt_count + 1,
    last_attempt_at = now(), delivered_at = null, last_error_code = null, updated_at = now()
  where public.workout_completion_push_delivery_log.status = 'failed'
     or (public.workout_completion_push_delivery_log.status = 'sending'
         and public.workout_completion_push_delivery_log.last_attempt_at < now() - interval '2 minutes')
  returning workout_log_id into v_claimed;
  return v_claimed is not null;
end;
$$;
revoke all on function public.claim_workout_completion_push_delivery(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_workout_completion_push_delivery(uuid, uuid) to service_role;

create or replace function public.notify_professional_on_student_workout_log()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_name text; v_enabled boolean;
begin
  if new.student_id is null or new.coach_id is null then return new; end if;
  if pg_catalog.strpos(coalesce(new.notes, ''), '[coachfitpro-completion:') = 0
     and pg_catalog.strpos(coalesce(new.notes, ''), '[coachfitpro-ended-early:') = 0 then return new; end if;
  select name, coalesce(notify_coach_on_workout_finish, true) into v_name, v_enabled
  from public.students where id = new.student_id and coach_id = new.coach_id;
  if v_name is null or not v_enabled then return new; end if;
  insert into public.notifications (user_id, title, body, read, event_type, entity_id, student_id)
  values (new.coach_id, v_name,
    case when pg_catalog.strpos(coalesce(new.notes, ''), '[coachfitpro-ended-early:') > 0
      then 'Encerrou o treino antes de concluir.' else 'Finalizou o treino.' end,
    false, 'student_workout_finished', new.id, new.student_id)
  on conflict (event_type, entity_id) where event_type is not null and entity_id is not null do nothing;
  return new;
end;
$$;
revoke all on function public.notify_professional_on_student_workout_log() from public, anon, authenticated;
drop trigger if exists workout_logs_notify_professional_after_student_finish on public.workout_logs;
create trigger workout_logs_notify_professional_after_student_finish after insert on public.workout_logs
for each row execute function public.notify_professional_on_student_workout_log();

commit;
