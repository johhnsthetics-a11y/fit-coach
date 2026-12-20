import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const MIGRATION = 'supabase/migrations/20261218120000_build66_coach_conversation_delete.sql'
const migration = read(MIGRATION)

const COACH = '11111111-1111-4111-8111-111111111111'
const OTHER_COACH = '22222222-2222-4222-8222-222222222222'
const STUDENT = '33333333-3333-4333-8333-333333333333'
const EX_STUDENT = '44444444-4444-4444-8444-444444444444'
const M1 = '55555555-5555-4555-8555-555555555551'
const M2 = '55555555-5555-4555-8555-555555555552'
const M3 = '55555555-5555-4555-8555-555555555553'
const M4 = '55555555-5555-4555-8555-555555555554'

let PGlite = null
try {
  ({ PGlite } = await import(process.env.PGLITE_MODULE_PATH || '@electric-sql/pglite'))
} catch {
  PGlite = null
}

async function buildDatabase() {
  const db = new PGlite()
  await db.exec(`
    do $$ begin create role anon; exception when duplicate_object then null; end $$;
    do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
    create schema auth;
    create function auth.uid() returns uuid language sql as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create table public.messages (
      id uuid primary key default gen_random_uuid(),
      coach_id uuid,
      student_id uuid,
      sender text not null,
      body text not null,
      attachment_url text,
      attachment_type text,
      attachment_name text,
      deleted_at timestamptz,
      read boolean default false
    );
  `)
  await db.exec(migration)
  await db.exec(`
    insert into public.messages (id, coach_id, student_id, sender, body, attachment_url, attachment_type, attachment_name) values
      ('${M1}', '${COACH}', '${STUDENT}', 'student', 'segredo do aluno', 'https://x/foto.jpg', 'image', 'foto.jpg'),
      ('${M2}', '${COACH}', '${STUDENT}', 'coach', 'resposta do treinador', null, null, null),
      ('${M3}', '${COACH}', '${EX_STUDENT}', 'student', 'aluno que saiu', null, null, null),
      ('${M4}', '${OTHER_COACH}', '${STUDENT}', 'student', 'outro profissional', null, null, null);
  `)
  return db
}

async function asUser(db, id, fn) {
  await db.exec(`select set_config('request.jwt.claim.sub', '${id}', false)`)
  try { return await fn() } finally { await db.exec(`select set_config('request.jwt.claim.sub', '', false)`) }
}

test('treinador apaga qualquer mensagem da própria conversa, inclusive de aluno que saiu', async (t) => {
  if (!PGlite) return t.skip('PGlite indisponível')
  const db = await buildDatabase()
  await asUser(db, COACH, async () => {
    await db.query(`select public.coach_delete_student_message('${M1}')`)
    const single = await db.query(`select body, attachment_url, deleted_at from public.messages where id = '${M1}'`)
    assert.equal(single.rows[0].body, 'Mensagem apagada')
    assert.equal(single.rows[0].attachment_url, null)
    assert.ok(single.rows[0].deleted_at)
    const count = await db.query(`select public.coach_delete_student_conversation('${EX_STUDENT}') as n`)
    assert.equal(Number(count.rows[0].n), 1)
    const rest = await db.query(`select public.coach_delete_student_conversation('${STUDENT}') as n`)
    assert.equal(Number(rest.rows[0].n), 1)
  })
  const rows = await db.query(`select id, body, deleted_at, attachment_url from public.messages where coach_id = '${COACH}' order by id`)
  assert.ok(rows.rows.every((row) => row.body === 'Mensagem apagada' && row.deleted_at && row.attachment_url === null))
})

test('treinador NÃO apaga mensagens de outro profissional', async (t) => {
  if (!PGlite) return t.skip('PGlite indisponível')
  const db = await buildDatabase()
  await asUser(db, COACH, async () => {
    await assert.rejects(() => db.query(`select public.coach_delete_student_message('${M4}')`), /sem permissao/)
    const count = await db.query(`select public.coach_delete_student_conversation('${STUDENT}') as n`)
    assert.equal(Number(count.rows[0].n), 2) // só M1 e M2 do próprio treinador
  })
  const other = await db.query(`select body from public.messages where id = '${M4}'`)
  assert.equal(other.rows[0].body, 'outro profissional')
})

test('sem sessão a função recusa', async (t) => {
  if (!PGlite) return t.skip('PGlite indisponível')
  const db = await buildDatabase()
  await assert.rejects(() => db.query(`select public.coach_delete_student_conversation('${STUDENT}')`), /Entre na sua conta profissional/)
})

test('SQL: security definer, só authenticated e soft delete', () => {
  assert.match(migration, /create or replace function public\.coach_delete_student_message\(p_message_id uuid\)/)
  assert.match(migration, /create or replace function public\.coach_delete_student_conversation\(p_student_id uuid\)/)
  assert.equal((migration.match(/security definer/g) || []).length, 2)
  assert.match(migration, /and coach_id = auth\.uid\(\)/)
  assert.match(migration, /body = 'Mensagem apagada'/)
  assert.match(migration, /attachment_url = null/)
  assert.match(migration, /revoke all on function public\.coach_delete_student_conversation\(uuid\) from public, anon;/)
  assert.match(migration, /grant execute on function public\.coach_delete_student_conversation\(uuid\) to authenticated;/)
})

test('cliente e UI: apagar mensagem de aluno e apagar conversa inteira', () => {
  const api = read('src/supabaseApi.js')
  assert.match(api, /export async function deleteRemoteConversationMessage\(messageId\) \{[\s\S]*?rpcRequest\('coach_delete_student_message'/)
  assert.match(api, /export async function deleteRemoteConversation\(studentId\) \{[\s\S]*?rpcRequest\('coach_delete_student_conversation'/)
  const app = read('src/App.jsx')
  assert.match(app, /async function clearStudentConversation\(studentId\)/)
  assert.match(app, /await deleteRemoteConversation\(studentId\)/)
  assert.match(app, /: await deleteRemoteConversationMessage\(message\.id\)/)
  assert.match(app, /onClearConversation=\{clearStudentConversation\}/)
  assert.match(app, /onClearConversation=\{onClearConversation\}/)
  assert.match(app, /canDelete\n\s+onEdit=\{onEditMessage\}/)
  const actions = app.match(/function MessageActions\(\{ message, canManage = false, canDelete = false, onEdit, onDelete \}\)/)
  assert.ok(actions)
  const conversation = read('src/chat/ChatConversation.jsx')
  assert.match(conversation, /import \{ ChatClearConversationControl \} from '\.\/ChatClearConversation'/)
  assert.match(conversation, /onClearConversation,\n\}\) \{/)
  assert.match(conversation, /<ChatClearConversationControl key=\{conversationId\} studentId=\{studentId\} contactName=\{contact\?\.name \|\| ''\} onClear=\{onClearConversation\} Icon=\{Icon\} \/>/)
  const control = read('src/chat/ChatClearConversation.jsx')
  assert.match(control, /Apagar a conversa com \$\{who\}\?/)
  assert.match(control, /await onClear\(studentId\)/)
})
