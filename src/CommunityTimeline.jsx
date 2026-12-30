import { useEffect, useRef, useState } from 'react'
import { communityApi as api } from './supabaseApi'
import { communityInitials, groupComments, rankingProgress, relativeTime } from './communitySocial'
import CommunityBadge from './CommunityBadge'
import { MentionInput, MentionText } from './CommunityMentions'
import './community-timeline.css'

function Icon({ name, filled = false }) {
  const paths = {
    heart: <path d="M20.8 8.6c0 4.5-8.8 10-8.8 10s-8.8-5.5-8.8-10a4.6 4.6 0 0 1 8.8-1.9 4.6 4.6 0 0 1 8.8 1.9Z" />,
    comment: <path d="M21 11a8.5 8.5 0 0 1-8.5 8.5 10 10 0 0 1-3.5-.7L3 21l1.8-5a8.5 8.5 0 1 1 16.2-5Z" />,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

function PostPhoto({ post, onLike }) {
  const [url, setUrl] = useState(post.imageUrl || '')
  const [failed, setFailed] = useState(false)
  const retried = useRef(false)
  const lastTap = useRef(0)
  useEffect(() => { setUrl(post.imageUrl || ''); setFailed(false); retried.current = false }, [post.imageUrl])
  useEffect(() => {
    let active = true
    if (!post.imageUrl && post.image_path) {
      void api.photoUrl(post.image_path).then(fresh => { if (active && fresh) setUrl(fresh) }).catch(() => {})
    }
    return () => { active = false }
  }, [post.imageUrl, post.image_path])
  async function retry() {
    if (retried.current) { setFailed(true); return }
    retried.current = true
    try {
      const fresh = await api.photoUrl(post.image_path, true)
      if (!fresh || fresh === url) setFailed(true)
      else setUrl(fresh)
    } catch { setFailed(true) }
  }
  if (failed || !url) return <p className="social-muted">Foto indisponível no momento.</p>
  return <img className="social-post-photo" src={url} alt="Foto da publicação" onError={retry} onClick={() => {
    const now = Date.now()
    if (now - lastTap.current < 300) onLike()
    lastTap.current = now
  }} />
}

export function SocialAvatar({ name, photo, ring }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [photo])
  return <span className={`social-avatar ${ring ? `social-ring ring-${ring}` : ''}`} aria-hidden="true">{photo && !failed
    ? <img src={photo} alt="" onError={() => setFailed(true)} /> : communityInitials(name)}</span>
}

export function StoryStrip({ entries, selfId, onRanking }) {
  const top = entries.slice(0, 3)
  const self = entries.find(item => item.id === selfId)
  if (self && !top.some(item => item.id === self.id)) top.push(self)
  if (!top.length) return null
  return <div className="social-stories" aria-label="Destaques do ranking">{top.map(item => <button key={item.id} type="button" onClick={onRanking}>
    <SocialAvatar name={item.name} photo={item.photo} ring={item.position <= 3 ? item.position : 'self'} />
    <strong>{item.position}º {item.id === selfId ? 'Você' : item.name?.split(' ')[0]}</strong><small>{item.xp.toLocaleString('pt-BR')} XP</small>
  </button>)}</div>
}

export function SocialRanking({ entries, selfId, onClose }) {
  const [period, setPeriod] = useState('all')
  const field = { week: 'weekXp', month: 'monthXp', all: 'xp' }[period]
  const rows = [...entries].sort((a, b) => b[field] - a[field] || a.name.localeCompare(b.name, 'pt-BR'))
  const self = entries.find(item => item.id === selfId)
  const progress = self ? rankingProgress(self.xp) : null
  return <section className="social-ranking"><header><h3>Ranking da turma</h3><button type="button" onClick={onClose}>Voltar ao feed</button></header>
    {progress && <div className="social-personal-progress">
      <div><strong>Seu progresso</strong><CommunityBadge xp={self.xp} /></div>
      <progress value={progress.percent} max={100} aria-label="Progresso até o próximo selo" />
      <small>{progress.nextLevel ? `Faltam ${progress.remaining.toLocaleString('pt-BR')} XP para ${progress.nextLevel}.` : 'Nível máximo alcançado.'}</small>
    </div>}
    <div className="social-periods" aria-label="Período">{[['week', 'Semana'], ['month', 'Mês'], ['all', 'Geral']].map(([key, label]) => <button key={key} type="button" aria-pressed={period === key} onClick={() => setPeriod(key)}>{label}</button>)}</div>
    {rows.length ? rows.map((item, index) => <div className={`social-rank-row ${item.id === selfId ? 'is-self' : ''}`} key={item.id}>
      <b>{index + 1}º</b><SocialAvatar name={item.name} photo={item.photo} ring={index < 3 ? index + 1 : null} />
      <span><strong>{item.id === selfId ? 'Você' : item.name}</strong><CommunityBadge xp={item.xp} /></span><b className="social-xp">{(item[field] || 0).toLocaleString('pt-BR')} XP</b>
    </div>) : <p className="social-muted">Ainda não há participantes no ranking.</p>}
  </section>
}

function CommentsSheet({ postId, communityId, actor, avatars, onClose, onChanged, onError }) {
  const dialog = useRef(null)
  const touch = useRef(0)
  const [items, setItems] = useState(null)
  const [body, setBody] = useState('')
  const [mentions, setMentions] = useState([])
  const [participants, setParticipants] = useState([])
  const [reply, setReply] = useState(null)
  const [busy, setBusy] = useState(false)
  const reload = async () => setItems(await api.socialComments(postId))
  useEffect(() => {
    let active = true
    if (communityId) void api.participants(communityId).then(rows => {
      if (active) setParticipants(rows.filter(row => row.user_id !== actor).map(row => ({ ...row, name: avatars?.get(row.user_id)?.name || row.name })))
    }).catch(() => {})
    return () => { active = false }
  }, [communityId, actor, avatars])
  useEffect(() => {
    dialog.current?.showModal()
    void reload().catch(error => { onError(error.message); setItems([]) })
    const viewport = window.visualViewport
    let frame = 0
    const update = () => {
      frame = 0
      const sheet = dialog.current
      if (!sheet) return
      const focused = sheet.contains(document.activeElement) && document.activeElement?.matches('input, textarea')
      const scale = Number(viewport?.scale) || 1
      const height = Number(viewport?.height) || window.innerHeight
      const inset = focused && Math.abs(scale - 1) < 0.02
        ? Math.max(0, window.innerHeight - height - (Number(viewport?.offsetTop) || 0)) : 0
      const keyboardOpen = inset > 80
      sheet.dataset.keyboardOpen = String(keyboardOpen)
      sheet.style.setProperty('--social-keyboard-inset', `${keyboardOpen ? Math.round(inset) : 0}px`)
      sheet.style.setProperty('--social-visual-height', `${Math.round(height)}px`)
    }
    const resize = () => { if (!frame) frame = window.requestAnimationFrame(update) }
    resize()
    viewport?.addEventListener('resize', resize)
    viewport?.addEventListener('scroll', resize)
    window.addEventListener('resize', resize)
    const sheet = dialog.current
    sheet?.addEventListener('focusin', resize)
    sheet?.addEventListener('focusout', resize)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      viewport?.removeEventListener('resize', resize); viewport?.removeEventListener('scroll', resize)
      window.removeEventListener('resize', resize)
      sheet?.removeEventListener('focusin', resize); sheet?.removeEventListener('focusout', resize)
    }
  }, [postId])
  async function run(action, activityChanged = false) {
    if (busy) return
    setBusy(true)
    try { await action(); await reload(); await onChanged(activityChanged) } catch (error) { onError(error.message) } finally { setBusy(false) }
  }
  function row(item, nested = false) {
    const liked = (item.community_comment_likes || []).some(like => like.user_id === actor)
    return <div className={`social-comment ${nested ? 'is-reply' : ''}`} key={item.id}>
      <SocialAvatar name={avatars?.get(item.author_id)?.name || item.author_label} photo={avatars?.get(item.author_id)?.url} />
      <div><strong>{avatars?.get(item.author_id)?.name || item.author_label}</strong> <small>{relativeTime(item.created_at)}</small><p><MentionText text={item.body} ids={item.mentioned_user_ids} avatars={avatars} /></p>
        <div className="social-comment-tools"><button type="button" onClick={() => setReply({ id: nested ? item.parent_id : item.id, name: item.author_label })}>Responder</button>
          {item.author_id === actor && <button type="button" disabled={busy} onClick={() => { if (window.confirm('Excluir este comentário?')) void run(() => api.deleteComment(item.id)) }}>Excluir</button>}</div></div>
      <button className={`social-like ${liked ? 'liked' : ''}`} type="button" aria-label="Curtir comentário" aria-pressed={liked} disabled={busy} onClick={() => void run(() => api.likeComment(item.id, liked))}><Icon name="heart" filled={liked} />{item.community_comment_likes?.length || ''}</button>
    </div>
  }
  return <dialog ref={dialog} className="social-sheet" onCancel={event => { event.preventDefault(); onClose() }}>
    <div className="social-sheet-handle" onTouchStart={event => { touch.current = event.touches[0].clientY }} onTouchEnd={event => { if (event.changedTouches[0].clientY - touch.current > 60) onClose() }} />
    <header><h3>Comentários</h3><button type="button" aria-label="Fechar" onClick={onClose}><Icon name="close" /></button></header>
    <div className="social-sheet-list">{items === null ? <p>Carregando…</p> : !items.length ? <p className="social-muted">Seja a primeira pessoa a comentar.</p> : groupComments(items).map(item => <div key={item.id}>{row(item)}{item.replies.map(r => row(r, true))}</div>)}</div>
    <form onSubmit={event => { event.preventDefault(); if (body.trim()) void run(async () => { await api.comment(postId, body, reply?.id, mentions); setBody(''); setMentions([]); setReply(null) }, true) }}>
      {reply && <div className="social-replying">Respondendo a {reply.name} <button type="button" onClick={() => setReply(null)}>Cancelar</button></div>}
      <div><SocialAvatar name="Você" /><MentionInput type="text" inputMode="text" enterKeyHint="send" aria-label="Adicionar comentário" placeholder="Comente ou use @ para marcar…" maxLength={1000} value={body} onChange={setBody} ids={mentions} onIdsChange={setMentions} participants={participants} avatars={avatars} /><button disabled={busy || !body.trim()}>Publicar</button></div>
    </form>
  </dialog>
}

export function SocialPost({ post, actor, owner, avatars, onChanged, onError, initialCommentsOpen = false, onCommentsClose }) {
  const [sheet, setSheet] = useState(initialCommentsOpen)
  const [report, setReport] = useState(null)
  const [reports, setReports] = useState(null)
  const preview = post.preview?.[0] || null
  const collaborators = (post.community_collaborators || []).filter(item => item.status === 'accepted')
  const [busy, setBusy] = useState(false)
  const liked = (post.community_likes || []).some(item => item.user_id === actor)
  const count = post.community_comments?.[0]?.count || 0
  async function run(action) {
    if (busy) return
    setBusy(true)
    try { await action(); await onChanged() } catch (error) { onError(error.message) } finally { setBusy(false) }
  }
  const like = () => { if (!liked) void run(() => api.like(post.id, false)) }
  return <article className="social-post">
    <header><SocialAvatar name={post.author_label} photo={post.avatar_url} /><div><strong>{post.author_label}{collaborators.map(item => ` e ${avatars?.get(item.user_id)?.name || 'Colaborador'}`).join('')}</strong><small>{relativeTime(post.created_at)}{collaborators.length ? ' · Colaboração' : ''}{post.pinned_at ? ' · Fixado' : ''}{post.hidden_at ? ' · Oculto' : ''}</small></div>
      <details className="social-menu"><summary aria-label="Opções da publicação"><Icon name="more" /></summary><div onClick={event => { event.currentTarget.parentElement.open = false }}>
        {owner ? <><button type="button" onClick={() => void run(() => api.moderate(post.id, post.pinned_at ? 'unpin' : 'pin'))}>{post.pinned_at ? 'Desafixar' : 'Fixar no topo'}</button>
          <button type="button" onClick={() => void run(() => api.moderate(post.id, post.hidden_at ? 'show' : 'hide'))}>{post.hidden_at ? 'Mostrar publicação' : 'Ocultar publicação'}</button>
          <button type="button" onClick={() => void run(async () => setReports(await api.reports([post.id])))}>Ver denúncias</button></> : null}
        {post.author_id !== actor && <><button type="button" onClick={() => setReport('')}>Denunciar</button><button type="button" onClick={() => { if (window.confirm('Bloquear participante?')) void run(() => owner ? api.moderate(post.id, 'block') : api.block(post.author_id)) }}>Bloquear participante</button></>}
        {post.author_id === actor && <button type="button" onClick={() => { if (window.confirm('Excluir publicação?')) void run(() => api.deletePost(post)) }}>Excluir</button>}
      </div></details></header>
    <p><MentionText text={post.body} ids={post.mentioned_user_ids} avatars={avatars} /></p>
    {post.image_path && <PostPhoto post={post} onLike={like} />}
    <div className="social-reactions"><button type="button" className={`social-like ${liked ? 'liked' : ''}`} aria-label="Curtir publicação" aria-pressed={liked} disabled={busy} onClick={() => void run(() => api.like(post.id, liked))}><Icon name="heart" filled={liked} /> {post.community_likes?.length || 0}</button>
      <button type="button" onClick={() => setSheet(true)} aria-label="Abrir comentários"><Icon name="comment" /> {count}</button></div>
    {preview && count > 0 && <p className="social-preview"><strong>{avatars?.get(preview.author_id)?.name || preview.author_label}</strong> {preview.body}</p>}
    {count > 0 && <button type="button" className="social-text-button" onClick={() => setSheet(true)}>Ver os {count} comentários</button>}
    {sheet && <CommentsSheet postId={post.id} communityId={post.community_id} actor={actor} avatars={avatars} onClose={() => { setSheet(false); onCommentsClose?.() }} onChanged={onChanged} onError={onError} />}
    {reports !== null && <section className="community-inline-form"><strong>Denúncias da publicação</strong>
      {reports.length ? reports.map((item, index) => <p key={index}>{item.reason}</p>) : <p>Nenhuma denúncia recebida.</p>}
      <button type="button" onClick={() => setReports(null)}>Fechar denúncias</button></section>}
    {report !== null && <form className="community-inline-form" onSubmit={event => { event.preventDefault(); if (report.trim()) void run(async () => { await api.report(post.id, report); setReport(null) }) }}><label>Motivo da denúncia<textarea required value={report} maxLength={500} onChange={event => setReport(event.target.value)} /></label><button disabled={busy || !report.trim()}>Enviar denúncia</button><button type="button" onClick={() => setReport(null)}>Cancelar</button></form>}
  </article>
}
