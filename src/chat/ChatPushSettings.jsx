import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  enableChatPushForConversation,
  getChatPushPermissionState,
  isNativeIosPushAvailable,
} from './chatPushNotifications'

// Chat notifications live in the settings (gear) screen, not in the chat header.
// All feedback is inline and dismissible, so it never covers the conversation.
export function ChatPushSettings({ viewerRole = 'coach', studentId = '', inviteCode = '' }) {
  const actorType = viewerRole === 'student' ? 'student' : 'coach'
  const context = useMemo(() => ({
    actorType,
    studentId: actorType === 'student' ? studentId : '',
    inviteCode: actorType === 'student' ? inviteCode : '',
  }), [actorType, inviteCode, studentId])
  const [state, setState] = useState('checking')
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    if (!isNativeIosPushAvailable()) {
      setState('hidden')
      return () => { active = false }
    }
    getChatPushPermissionState(context)
      .then((result) => {
        if (!active) return
        if (!result.available) {
          setState('hidden')
          return
        }
        if (result.permission === 'granted') {
          setState('enabled')
          enableChatPushForConversation(context, { requestPermission: false }).catch(() => undefined)
          return
        }
        setState(result.permission === 'denied' ? 'denied' : 'prompt')
      })
      .catch(() => { if (active) setState('hidden') })
    return () => { active = false }
  }, [context])

  useEffect(() => {
    if (!feedback) return undefined
    const timer = window.setTimeout(() => setFeedback(''), 6000)
    return () => window.clearTimeout(timer)
  }, [feedback])

  const enable = useCallback(async () => {
    if (busy) return
    setBusy(true)
    setFeedback('')
    try {
      const result = await enableChatPushForConversation(context, { requestPermission: true })
      if (result.ok) {
        setState('enabled')
        setFeedback('Notificações de mensagens ativadas.')
      } else if (result.reason === 'denied') {
        setState('denied')
        setFeedback('Notificações bloqueadas. Libere em Ajustes do iPhone → Coach Fit Pro.')
      } else if (result.reason === 'permission') {
        setState('prompt')
        setFeedback('Permita notificações para receber as mensagens.')
      } else {
        setFeedback('Não foi possível ativar agora. Tente novamente.')
      }
    } catch {
      setFeedback('Não foi possível ativar agora. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }, [busy, context])

  if (state === 'checking' || state === 'hidden') return null
  const enabled = state === 'enabled'
  const status = enabled
    ? 'Ativadas neste iPhone'
    : state === 'denied'
      ? 'Bloqueadas. Libere em Ajustes do iPhone.'
      : 'Desativadas'
  return (
    <div className="chat-push-settings">
      <div className="chat-push-settings-row">
        <div className="chat-push-settings-copy">
          <strong>Notificações de mensagens</strong>
          <span>{status}</span>
        </div>
        {!enabled && (
          <button type="button" className="chat-push-settings-button" onClick={enable} disabled={busy}>
            {busy ? 'Ativando...' : 'Ativar'}
          </button>
        )}
      </div>
      {feedback ? (
        <div className="chat-push-settings-feedback" role="status" aria-live="polite">
          <span>{feedback}</span>
          <button type="button" aria-label="Fechar aviso" onClick={() => setFeedback('')}>×</button>
        </div>
      ) : null}
    </div>
  )
}
