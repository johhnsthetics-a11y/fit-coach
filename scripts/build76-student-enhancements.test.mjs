import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  DEFAULT_WATER_REMINDER,
  buildDailyReminderSlots,
  buildWaterReminderMessage,
  countDailyWaterReminders,
  describeReminderWindow,
  getDueWaterReminder,
  getNextWaterReminder,
  loadWaterReminder,
  normalizeWaterReminder,
  saveWaterReminder,
  sendNativeLocalNotification,
  waterReminderStorageKey,
} from '../src/studentHydrationReminder.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8')

test('build 75: lembrete de água com intervalo e horário configuráveis', () => {
  const slots = buildDailyReminderSlots({ enabled: true, intervalMinutes: 60, startTime: '07:00', endTime: '22:00' })
  assert.equal(slots.length, 15)
  assert.deepEqual(slots[0], { hour: 7, minute: 0 })
  assert.deepEqual(slots[14], { hour: 21, minute: 0 })
  assert.equal(countDailyWaterReminders({ intervalMinutes: 30, startTime: '08:00', endTime: '20:00' }), 24)
  assert.match(describeReminderWindow({ intervalMinutes: 90, startTime: '06:30', endTime: '18:00' }), /8 lembretes por dia, das 06:30 às 18:00/)
})

test('build 75: lembrete desligado, normalização e persistência', () => {
  assert.equal(getNextWaterReminder({ ...DEFAULT_WATER_REMINDER, enabled: false }), null)
  const on = { enabled: true, intervalMinutes: 60, startTime: '07:00', endTime: '22:00' }
  assert.ok(getDueWaterReminder(on, new Date(2026, 11, 21, 9, 0)).key.endsWith('09:00'))
  assert.equal(getDueWaterReminder(on, new Date(2026, 11, 21, 9, 1)), null)
  assert.equal(getDueWaterReminder(on, new Date(2026, 11, 21, 23, 0)), null)
  assert.equal(typeof sendNativeLocalNotification, 'function')
  const fixed = normalizeWaterReminder({ enabled: true, intervalMinutes: 999, startTime: '25:99', endTime: '10:00' })
  assert.equal(fixed.intervalMinutes, 60)
  assert.equal(fixed.startTime, '07:00')
  assert.equal(fixed.endTime, '22:00')
  const memory = new Map()
  const storage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) }
  const key = waterReminderStorageKey('aluno-1')
  assert.equal(saveWaterReminder(storage, key, { enabled: true, intervalMinutes: 45 }), true)
  assert.equal(loadWaterReminder(storage, key).intervalMinutes, 45)
  assert.equal(loadWaterReminder({ getItem: () => '{quebrado' }, key).enabled, false)
  const message = buildWaterReminderMessage('Ana', 2500)
  assert.match(message.title, /Ana/)
  assert.match(message.body, /2,5 L/)
})

test('build 75: notificações locais agendadas no iPhone e uso no navegador', () => {
  const reminder = read('src/studentHydrationReminder.js')
  assert.match(reminder, /@capacitor\/local-notifications/)
  assert.match(reminder, /schedule: \{ at, allowWhileIdle: true \}/)
  assert.match(reminder, /goalReached \? \[1\] : \[0, 1\]/)
  assert.match(reminder, /LocalNotifications\.cancel/)
  const app = read('src/App.jsx')
  assert.doesNotMatch(app, /Notificações indisponíveis neste navegador/)
  assert.match(app, /Lembrete para beber água/)
  assert.match(app, /student-water-reminder-switch/)
  assert.match(app, /syncNativeWaterReminders\(waterReminder/)
})

test('build 75: página Lista de compras para aluno e paciente', () => {
  const app = read('src/App.jsx')
  assert.match(app, /function StudentShoppingList\(/)
  assert.match(app, /if \(activeTab === 'compras'\)/)
  assert.match(app, /\{ id: 'compras', label: 'Lista de compras', icon: 'cart', tone: 'amber' \}/)
  assert.match(app, /const studentPortalTabIds = new Set\(\['inicio', 'treino', 'dieta', 'compras'/)
  assert.match(app, /const patientPortalTabIds = new Set\(\['inicio', 'dieta', 'compras'/)
  assert.match(app, /placeholder="Digite o que deseja comprar"/)
  assert.match(app, /fitcoach-shopping-list-/)
})

test('build 75: abertura Traço também para aluno e paciente', () => {
  const app = read('src/App.jsx')
  assert.match(app, /import LaunchTransition from '\.\/LaunchTransition'/)
  assert.match(app, /function StudentEntranceLaunch\(\)/)
  assert.match(app, /<StudentEntranceLaunch \/>/)
  assert.match(read('src/LaunchTransition.jsx'), /onDone\?\.\(\)/)
})

test('build 75: plugin de notificações locais declarado para o iOS', () => {
  const pkg = JSON.parse(read('package.json'))
  assert.ok(pkg.dependencies['@capacitor/local-notifications'])
  const spm = read('ios/App/CapApp-SPM/Package.swift')
  assert.match(spm, /CapacitorLocalNotifications/)
  assert.match(read('pnpm-lock.yaml'), /@capacitor\/local-notifications/)
})

test('build 75: pagina Notificacoes, zoom sem resquicio e aviso do cronometro natural', () => {
  const app = read('src/App.jsx')
  const css = read('src/student-reminder-shopping.css')
  assert.match(app, /function StudentNotificationsPage/)
  assert.match(app, /if \(activeTab === 'notificacoes'\)/)
  assert.match(app, /patientPortalTabIds = new Set\(\['inicio', 'dieta', 'compras', 'notificacoes'/)
  assert.match(app, /if \(!notifPrefs.checkin\) return/)
  assert.doesNotMatch(app, /Cronômetro ativo na Tela Bloqueada/)
  assert.match(app, /<ProfileAvatar name=\{student\.name\} src=\{student\.photo\} size="md" \/><p className="min-w-0 truncate text-lg font-black">\{student\.name\}/)
  assert.match(css, /font-size: 16px;/)
})

test('build 75: chaves de notificacao ligam e desligam a entrega', () => {
  const app = read('src/App.jsx')
  // Check-in: chega no iPhone nativo, nao repete no mesmo dia e respeita a chave
  assert.match(app, /if \(!nativeLocalNotifications && \(!\('Notification' in window\) \|\| Notification\.permission !== 'granted'\)\) return/)
  assert.match(app, /fitcoach-checkin-notified-/)
  assert.match(app, /\?alunoTab=checkin` \}, nativeFallback: true \},/)
  // Meta de agua: so envia com a chave ligada
  assert.match(app, /if \(notifPrefs\.waterGoal && readLocalStorage\(waterGoalNoticeKey, ''\) !== '1'\)/)
  // Lembrete: desligar limpa os agendamentos nativos
  assert.match(app, /await clearNativeWaterReminders\(\)/)
  // Ligar meta/check-in pede permissao quando ainda nao foi pedida
  assert.match(app, /const togglePref = \(patch\) => \{/)
  assert.match(app, /togglePref\(\{ checkin: prefs\.checkin === false \}\)/)
})
test('build 76: aviso da meta de agua aparece com o app aberto no iPhone', () => {
  const cfg = read('capacitor.config.json')
  const reminder = read('src/studentHydrationReminder.js')
  assert.match(cfg, /"LocalNotifications": \{\s*"presentationOptions": \["badge", "sound", "banner", "list"\]/)
  assert.equal((reminder.match(/foreground: true,/g) || []).length, 2)
  assert.match(reminder, /build76/)
})
test('build 76: Dynamic Island do cardio mostra tempo decorrido, nao contagem do descanso', () => {
  const s = read('ios/App/CoachFitRestActivityExtension/WorkoutRestLiveActivity.swift')
  assert.match(s, /if context\.state\.isCardio \{\s*cardioElapsedText\(context\.state\)/)
  assert.match(s, /Image\(systemName: context\.state\.isCardio \? "figure\.walk" : "timer"\)/)
})
