// Build 74 - lembrete para beber água no app do aluno/paciente.
// No iPhone (app nativo) usa notificações locais, que chegam com o app fechado.
// No navegador usa a notificação do sistema enquanto o app estiver aberto.
import { Capacitor } from '@capacitor/core'

export const WATER_REMINDER_MARK = 'coach-fit-pro-water-reminder-build76-20261221'

export const WATER_REMINDER_INTERVAL_OPTIONS = [
  { minutes: 30, label: '30 minutos' },
  { minutes: 45, label: '45 minutos' },
  { minutes: 60, label: '1 hora' },
  { minutes: 90, label: '1 hora e 30 minutos' },
  { minutes: 120, label: '2 horas' },
  { minutes: 180, label: '3 horas' },
]

export const DEFAULT_WATER_REMINDER = Object.freeze({
  enabled: false,
  intervalMinutes: 60,
  startTime: '07:00',
  endTime: '22:00',
})

const FIRST_NATIVE_NOTIFICATION_ID = 7400
const MAX_DAILY_SLOTS = 48
const NATIVE_REMINDER_CAPACITY = 99
const NATIVE_INSTANT_NOTIFICATION_ID = 7499

export function waterReminderStorageKey(studentId = '') {
  return `fitcoach-water-reminder-${studentId || 'aluno'}`
}

function parseClock(value, fallback = '07:00') {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || '').trim())
  if (!match) return parseClock(fallback, '00:00')
  const hour = Math.min(23, Math.max(0, Number(match[1])))
  const minute = Math.min(59, Math.max(0, Number(match[2])))
  return { hour, minute }
}

export function formatClock({ hour, minute }) {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

export function normalizeWaterReminder(raw = {}) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const interval = WATER_REMINDER_INTERVAL_OPTIONS.some((option) => option.minutes === Number(source.intervalMinutes))
    ? Number(source.intervalMinutes)
    : DEFAULT_WATER_REMINDER.intervalMinutes
  let start = parseClock(source.startTime, DEFAULT_WATER_REMINDER.startTime)
  let end = parseClock(source.endTime, DEFAULT_WATER_REMINDER.endTime)
  if (end.hour * 60 + end.minute <= start.hour * 60 + start.minute) {
    start = { hour: 7, minute: 0 }
    end = { hour: 22, minute: 0 }
  }
  return {
    enabled: Boolean(source.enabled),
    intervalMinutes: interval,
    startTime: formatClock(start),
    endTime: formatClock(end),
  }
}

export function loadWaterReminder(storage, key) {
  try {
    const serialized = storage?.getItem?.(key)
    if (!serialized) return { ...DEFAULT_WATER_REMINDER }
    return normalizeWaterReminder(JSON.parse(serialized))
  } catch {
    return { ...DEFAULT_WATER_REMINDER }
  }
}

export function saveWaterReminder(storage, key, settings) {
  try {
    storage?.setItem?.(key, JSON.stringify(normalizeWaterReminder(settings)))
    return true
  } catch {
    return false
  }
}

// Horários de lembrete do dia (inclusive no início, antes do fim).
export function buildDailyReminderSlots(rawSettings = {}) {
  const settings = normalizeWaterReminder(rawSettings)
  const start = parseClock(settings.startTime)
  const end = parseClock(settings.endTime)
  const startMinutes = start.hour * 60 + start.minute
  const endMinutes = end.hour * 60 + end.minute
  const slots = []
  for (let minute = startMinutes; minute < endMinutes && slots.length < MAX_DAILY_SLOTS; minute += settings.intervalMinutes) {
    slots.push({ hour: Math.floor(minute / 60), minute: minute % 60 })
  }
  return slots
}

export function countDailyWaterReminders(settings) {
  return buildDailyReminderSlots(settings).length
}

// Próximo lembrete a partir de `now`. Retorna null quando os lembretes estão desligados
// ou quando o dia de lembretes já terminou.
export function getNextWaterReminder(rawSettings, now = new Date()) {
  const settings = normalizeWaterReminder(rawSettings)
  if (!settings.enabled) return null
  const slots = buildDailyReminderSlots(settings)
  if (!slots.length) return null
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const upcoming = slots.find((slot) => slot.hour * 60 + slot.minute > nowMinutes)
  if (upcoming) {
    return {
      at: new Date(now.getFullYear(), now.getMonth(), now.getDate(), upcoming.hour, upcoming.minute, 0, 0),
      key: `${now.toLocaleDateString('sv-SE')} ${formatClock(upcoming)}`,
    }
  }
  return { at: null, key: `${now.toLocaleDateString('sv-SE')} encerrado` }
}

// Lembrete que deve tocar AGORA (o minuto atual é um horário da lista). Usado no navegador.
export function getDueWaterReminder(rawSettings, now = new Date()) {
  const settings = normalizeWaterReminder(rawSettings)
  if (!settings.enabled) return null
  const clock = formatClock({ hour: now.getHours(), minute: now.getMinutes() })
  const slot = buildDailyReminderSlots(settings).find((item) => formatClock(item) === clock)
  return slot ? { key: `${now.toLocaleDateString('sv-SE')} ${clock}`, slot } : null
}

export function describeReminderWindow(rawSettings = {}) {
  const settings = normalizeWaterReminder(rawSettings)
  const total = countDailyWaterReminders(settings)
  if (!total) return 'Defina um horário de início e de fim para os lembretes.'
  return `${total} ${total === 1 ? 'lembrete' : 'lembretes'} por dia, das ${settings.startTime} às ${settings.endTime}.`
}

export function buildWaterReminderMessage(studentFirstName = '', goalMl = 0) {
  const goalLiters = Number(goalMl) > 0
    ? (Number(goalMl) / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
    : ''
  const title = studentFirstName ? `${studentFirstName}, hora de beber água` : 'Hora de beber água'
  const body = goalLiters
    ? `Faça uma pausa e beba um copo agora para chegar aos ${goalLiters} L de hoje.`
    : 'Faça uma pausa e beba um copo de água agora.'
  return { title, body }
}

export function isNativeLocalNotificationsAvailable() {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios'
  } catch {
    return false
  }
}

export async function getWaterReminderPermissionState() {
  if (!isNativeLocalNotificationsAvailable()) {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'web'
    return Notification.permission === 'granted' ? 'granted' : Notification.permission === 'denied' ? 'denied' : 'prompt'
  }
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const permission = await LocalNotifications.checkPermissions()
    if (permission.display === 'granted') return 'granted'
    return permission.display === 'denied' ? 'denied' : 'prompt'
  } catch {
    return 'unsupported'
  }
}

export async function requestWaterReminderPermission() {
  if (!isNativeLocalNotificationsAvailable()) {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'web'
    if (Notification.permission !== 'default') return Notification.permission
    return Notification.requestPermission()
  }
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const permission = await LocalNotifications.requestPermissions()
    return permission.display === 'granted' ? 'granted' : permission.display === 'denied' ? 'denied' : 'prompt'
  } catch {
    return 'unsupported'
  }
}

// Remove os lembretes antigos e, se ativados, agenda um lembrete por horário,
// repetido todos os dias, direto no iPhone (funciona com o app fechado).
export async function syncNativeWaterReminders(rawSettings, { studentFirstName = '', goalMl = 0, goalReached = false } = {}) {
  if (!isNativeLocalNotificationsAvailable()) return { ok: false, reason: 'web', count: 0 }
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  const pending = await LocalNotifications.getPending()
  const ours = (pending?.notifications || []).filter((item) => item?.id >= FIRST_NATIVE_NOTIFICATION_ID && item.id < FIRST_NATIVE_NOTIFICATION_ID + NATIVE_REMINDER_CAPACITY)
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((item) => ({ id: item.id })) })

  const permission = await LocalNotifications.checkPermissions()
  if (permission.display !== 'granted') return { ok: false, reason: 'permission', count: 0 }
  const settings = normalizeWaterReminder(rawSettings)
  if (!settings.enabled) return { ok: true, reason: 'disabled', count: 0 }

  const slots = buildDailyReminderSlots(settings)
  const message = buildWaterReminderMessage(studentFirstName, goalMl)
  const now = new Date()
  const dates = goalReached ? [1] : [0, 1]
  const upcoming = dates.flatMap((day) => slots.map((slot) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, slot.hour, slot.minute)))
    .filter((at) => at > now).slice(0, 60)
  const notifications = upcoming.map((at, index) => ({
    id: FIRST_NATIVE_NOTIFICATION_ID + index,
    title: message.title,
    body: message.body,
    schedule: { at, allowWhileIdle: true },
    foreground: true,
    smallIcon: 'ic_stat_icon_config_sample',
    presentAlert: true,
    presentBanner: true,
    extra: { url: `${window.location.pathname}?alunoTab=agua`, kind: 'water-reminder' },
  }))
  await LocalNotifications.schedule({ notifications })
  return { ok: true, reason: 'scheduled', count: notifications.length }
}

export async function clearNativeWaterReminders() {
  if (!isNativeLocalNotificationsAvailable()) return
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const pending = await LocalNotifications.getPending()
    const ours = (pending?.notifications || []).filter((item) => item?.id >= FIRST_NATIVE_NOTIFICATION_ID && item.id < FIRST_NATIVE_NOTIFICATION_ID + NATIVE_REMINDER_CAPACITY)
    if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((item) => ({ id: item.id })) })
  } catch {
    // Sem permissão o agendamento simplesmente não existe.
  }
}

// Aviso avulso no iPhone (ex.: meta de água concluída). Retorna false fora do app nativo.
export async function sendNativeLocalNotification(title, body, { url = '' } = {}) {
  if (!isNativeLocalNotificationsAvailable()) return false
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const permission = await LocalNotifications.checkPermissions()
    if (permission.display !== 'granted') return false
    await LocalNotifications.schedule({
      notifications: [{
        id: NATIVE_INSTANT_NOTIFICATION_ID,
        title,
        body,
        schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true },
        foreground: true,
        smallIcon: 'ic_stat_icon_config_sample',
        extra: url ? { url } : {},
      }],
    })
    return true
  } catch {
    return false
  }
}
