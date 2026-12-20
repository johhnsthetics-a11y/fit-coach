import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import LaunchTransition from './LaunchTransition'
import PasswordRecoveryFlow, { isPasswordRecoveryRoute } from './PasswordRecoveryFlow'
import { installChatWallpaperEnhancements } from '../chatWallpaperEnhancements'
import './index.css'
import './trainer-workout-workspace.css'
import './student-workout-execution-build29.css'
import './chat/chat.css'
import '../chat-wallpaper.css'
import '../chat-wallpaper-theme.css'
import './StudentAnamnesisWorkspace.css'
import './student-workout-figma-dark.css'
import './student-workout-polish-build34.css'
import './student-workout-xp-celebration-build35.css'
import './student-workout-polish-build36.css'
import './student-workout-polish-build37.css'
import './student-workout-polish-build38.css'
import './student-workout-polish-build39.css'
import './student-workout-rest-background-build40.css'
import './build46-type-v0.css'
import './build46-sales-showcase-v0.css'
import './build46-ux-polish.css'
import './student-workout-video-cta.css'
import './workout-experience.css'

const RECOVERY_KEY = 'coachfitpro-error-recovery-stage'
function recoverFromUnexpectedError(error, source) {
  try {
    window.localStorage.setItem('coachfitpro-last-error', JSON.stringify({
      message: 'Erro inesperado',
      type: String(error?.name || 'Error').replace(/[^A-Za-z]/g, '').slice(0, 40) || 'Error',
      source,
      createdAt: new Date().toISOString(),
    }))
  } catch {
    // Diagnostico opcional.
  }
  try {
    const stage = window.sessionStorage.getItem(RECOVERY_KEY) || '0'
    if (stage === '0') {
      window.sessionStorage.setItem(RECOVERY_KEY, '1')
      window.location.reload()
    } else if (stage === '1') {
      window.sessionStorage.setItem(RECOVERY_KEY, '2')
      window.localStorage.clear()
      window.location.reload()
    }
  } catch {
    // Sem storage, o botao manual continua disponivel.
  }
}
class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error('Coach Fit Pro interface error', error)
    recoverFromUnexpectedError(error, 'outer')
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="fit-gradient-bg grid min-h-screen place-items-center p-4 text-zinc-100">
          <section className="w-full max-w-lg rounded-md border border-white/10 bg-zinc-950/90 p-6 text-center shadow-2xl">
            <p className="text-xs font-black uppercase text-emerald-300">Coach Fit Pro</p>
            <h1 className="mt-3 text-2xl font-black">Não foi possível exibir esta tela</h1>
            <p className="mt-3 text-sm leading-6 text-zinc-400">Seus dados salvos não foram apagados. Atualize o aplicativo para tentar novamente.</p>
            <div className="mt-6 grid gap-3">
              <button type="button" onClick={() => window.location.reload()} className="w-full rounded-md bg-emerald-500 px-4 py-3 text-sm font-black text-zinc-950">
                Atualizar aplicativo
              </button>
              <button type="button" onClick={() => {
                try {
                  window.sessionStorage.removeItem(RECOVERY_KEY)
                  window.localStorage.clear()
                } catch {
                  // A recarga ainda acontece.
                }
                window.location.reload()
              }} className="w-full rounded-md border border-white/15 px-4 py-3 text-sm font-bold text-zinc-200">
                Limpar dados do app e recarregar
              </button>
            </div>
          </section>
        </main>
      )
    }

    return this.props.children
  }
}

function CoachFitRoot() {
  const [recoveryOnly, setRecoveryOnly] = React.useState(() => isPasswordRecoveryRoute())

  React.useEffect(() => {
    const syncRoute = () => setRecoveryOnly(isPasswordRecoveryRoute())
    window.addEventListener('popstate', syncRoute)
    return () => window.removeEventListener('popstate', syncRoute)
  }, [])

  return recoveryOnly
    ? <PasswordRecoveryFlow />
    : (
      <>
        <App />
        <PasswordRecoveryFlow />
      </>
    )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <CoachFitRoot />
      <LaunchTransition />
    </AppErrorBoundary>
  </React.StrictMode>,
)

installChatWallpaperEnhancements()

if ('serviceWorker' in navigator && import.meta.env.PROD && window.location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js').catch(() => {})
  })
} else if ('serviceWorker' in navigator && import.meta.env.DEV) {
  window.addEventListener('load', async () => {
    const registrations = await navigator.serviceWorker.getRegistrations().catch(() => [])
    await Promise.all(registrations.map((registration) => registration.unregister()))
    if ('caches' in window) {
      const cacheNames = await window.caches.keys().catch(() => [])
      await Promise.all(cacheNames.filter((name) => name.startsWith('coach-fit-pro-')).map((name) => window.caches.delete(name)))
    }
  })
}
