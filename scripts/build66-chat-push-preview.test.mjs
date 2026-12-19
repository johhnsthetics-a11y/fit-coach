import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const fn = read('supabase/functions/chat-message-push/index.ts')

test('push encaminha somente o token Bearer para autenticar o treinador', () => {
  assert.ok(fn.includes(String.raw`replace(/^Bearer\s+/i, '')`))
  assert.match(fn, /await admin\.auth\.getUser\(accessToken\)/)
})

test('push mostra nome de quem enviou e prévia da mensagem (estilo WhatsApp)', () => {
  assert.match(fn, /select\('id, coach_id, student_id, sender, body, attachment_type, deleted_at'\)/)
  assert.match(fn, /const senderName = actor\.actorType === 'student'/)
  assert.match(fn, /getStudentDisplayName\(admin, studentId\)/)
  assert.match(fn, /getCoachDisplayName\(admin, String\(message\.coach_id\)\)/)
  assert.match(fn, /alert: \{\s+title: senderName,\s+body: buildMessagePreview\(message\),\s+\}/)
  assert.match(fn, /badge: unreadCount,/)
  assert.match(fn, /'mutable-content': 1,/)
  assert.match(fn, /sound: 'default',/)
})

test('nomes vêm das tabelas certas e são limitados', () => {
  assert.match(fn, /from\('students'\)\.select\('name'\)\.eq\('id', studentId\)\.maybeSingle\(\)/)
  assert.match(fn, /from\('coach_settings'\)\.select\('public_name'\)\.eq\('coach_id', coachId\)\.maybeSingle\(\)/)
  assert.match(fn, /slice\(0, 60\)/)
})

test('contador de não lidas por conversa e por papel', () => {
  assert.match(fn, /from\('messages'\)\.select\('id', \{ count: 'exact', head: true \}\)\.eq\('read', false\)/)
  assert.match(fn, /recipientType === 'coach'\n\s+\? await query\.eq\('coach_id', recipientId\)\.eq\('sender', 'student'\)\n\s+: await query\.eq\('student_id', recipientId\)\.eq\('sender', 'coach'\)/)
  assert.match(fn, /Math\.min\(99, Number\(count\) \|\| 0\)/)
})

test('prévia cobre texto, foto, áudio/arquivo e mensagem apagada', () => {
  assert.match(fn, /if \(message\.deleted_at\) return 'Mensagem apagada'/)
  assert.match(fn, /if \(kind\.includes\('image'\) \|\| kind === 'photo'\) return 'Foto'/)
  assert.match(fn, /if \(kind\.includes\('audio'\) \|\| kind\.includes\('video'\)\) return 'Áudio'/)
  assert.match(fn, /if \(kind\) return 'Arquivo'/)
  assert.ok(fn.includes(String.raw`replace(/\s+/g, ' ')`))
  assert.match(fn, /text\.length > 140/)
})

test('app registra o aparelho silenciosamente ao abrir (treinador e aluno)', () => {
  const client = read('src/chat/chatPushNotifications.js')
  assert.match(client, /export async function syncChatPushRegistration\(context = \{\}\) \{/)
  assert.match(client, /return enableChatPushForConversation\(context, \{ requestPermission: false \}\)/)
  const app = read('src/App.jsx')
  assert.match(app, /syncChatPushRegistration\(\{ actorType: 'coach', studentId: '', inviteCode: '' \}\)/)
  assert.match(app, /syncChatPushRegistration\(\{ actorType: 'student', studentId: student\.id, inviteCode: inviteCode \|\| '' \}\)/)
})
