import { useState } from 'react'

// Coach-only action: deletes the whole conversation with a student/patient
// (also former students, since the server checks only that the coach owns it).
export function ChatClearConversationControl({ studentId, contactName = '', onClear, Icon }) {
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  async function clearConversation() {
    if (busy || typeof onClear !== 'function') return
    const who = contactName || 'este aluno'
    if (!window.confirm(`Apagar a conversa com ${who}? Todas as mensagens serão removidas para os dois lados.`)) return
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await onClear(studentId)
      setFeedback('Conversa apagada.')
    } catch (clearError) {
      setError(clearError?.message || 'Não foi possível apagar a conversa.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="chat-push-control">
      <button
        type="button"
        className="chat-push-button"
        aria-label="Apagar conversa"
        title="Apagar conversa"
        disabled={busy}
        onClick={clearConversation}
      >
        {Icon ? <Icon name="trash" className="chat-action-icon" /> : <span aria-hidden="true">Apagar</span>}
      </button>
      {busy ? <span className="chat-push-feedback" role="status">Apagando conversa…</span> : null}
      {!busy && feedback ? <span className="chat-push-feedback" role="status">{feedback}</span> : null}
      {!busy && error ? <span className="chat-push-feedback" role="alert">{error}</span> : null}
    </div>
  )
}
