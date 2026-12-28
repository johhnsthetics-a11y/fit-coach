-- Build 66: the professional can delete messages/conversations with any student
-- or patient that belongs to them, including students that were unlinked or
-- transferred later (ownership is checked on messages.coach_id, not on the
-- current students link). Messages are soft-deleted: body and attachments are
-- cleared and deleted_at is set, so nothing private remains readable.
begin;

create or replace function public.coach_delete_student_message(p_message_id uuid)
returns public.messages
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  saved public.messages%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Entre na sua conta profissional';
  end if;
  if p_message_id is null then
    raise exception 'Mensagem invalida';
  end if;
  update public.messages
  set
    body = 'Mensagem apagada',
    attachment_url = null,
    attachment_type = null,
    attachment_name = null,
    deleted_at = coalesce(deleted_at, now())
  where id = p_message_id
    and coach_id = auth.uid()
  returning * into saved;
  if saved.id is null then
    raise exception 'Mensagem nao encontrada ou sem permissao';
  end if;
  return saved;
end;
$$;

create or replace function public.coach_delete_student_conversation(p_student_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  deleted_count integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Entre na sua conta profissional';
  end if;
  if p_student_id is null then
    raise exception 'Aluno invalido';
  end if;
  update public.messages
  set
    body = 'Mensagem apagada',
    attachment_url = null,
    attachment_type = null,
    attachment_name = null,
    deleted_at = coalesce(deleted_at, now())
  where student_id = p_student_id
    and coach_id = auth.uid()
    and deleted_at is null;
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.coach_delete_student_message(uuid) from public, anon;
revoke all on function public.coach_delete_student_conversation(uuid) from public, anon;
grant execute on function public.coach_delete_student_message(uuid) to authenticated;
grant execute on function public.coach_delete_student_conversation(uuid) to authenticated;

commit;
