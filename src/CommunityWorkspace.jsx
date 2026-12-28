import { useCallback, useEffect, useRef, useState } from 'react'
import { communityApi as api, loadCoachAvatarState } from './supabaseApi'
import './community-workspace.css'

function contrastText(hex) {
  const rgb = (hex.match(/[\da-f]{2}/gi) || []).map(v => parseInt(v, 16) / 255)
  const [r, g, b] = rgb.map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#10231c' : '#ffffff'
}

function MemberAvatar({ student }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [student.photo])
  const initials = (student.name || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  return <span className="community-member-avatar" aria-hidden="true">{student.photo && !failed
    ? <img src={student.photo} alt="" loading="lazy" onError={() => setFailed(true)} /> : initials}</span>
}

function BrandingDialog({ current, logoUrl, busy, saveError, onClose, onSave }) {
  const dialog = useRef(null)
  const [color, setColor] = useState(current.brand_color || '#08765A')
  const [accent, setAccent] = useState(current.brand_accent || '#49E5BD')
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { dialog.current?.showModal() }, [])
  useEffect(() => {
    if (!file) { setPreview(''); return undefined }
    const url = URL.createObjectURL(file); setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  function choose(event) {
    const next = event.target.files?.[0]
    if (!next) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type) || next.size > 2097152) {
      setError('Escolha uma imagem JPG, PNG ou WebP de até 2 MB.'); event.target.value = ''; return
    }
    setError(''); setFile(next)
  }
  return <dialog ref={dialog} className="community-dialog" onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
    <form onSubmit={event => { event.preventDefault(); void onSave(color, accent, file) }}>
      <header><h3>Identidade da comunidade</h3><button type="button" disabled={busy} onClick={onClose} aria-label="Fechar"><CommunityIcon name="close" /></button></header>
      <div className="community-brand-preview" style={{ background: color, color: contrastText(color), borderBottomColor: accent }}>
        <span className="community-brand-logo">{preview || logoUrl ? <img src={preview || logoUrl} alt="Prévia da logo" /> : <CommunityIcon name="image" />}</span><strong>{current.name}</strong>
      </div>
      <label>Logo da comunidade<input type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} /><small>JPG, PNG ou WebP, até 2 MB.</small></label>
      <div className="community-color-fields"><label>Cor principal<input type="color" value={color} onChange={event => setColor(event.target.value)} /></label><label>Cor de destaque<input type="color" value={accent} onChange={event => setAccent(event.target.value)} /></label></div>
      {(error || saveError) && <p role="alert" className="community-error">{error || saveError}</p>}
      <button className="community-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar identidade'}</button>
    </form>
  </dialog>
}

function errorText(error) {
  const message = error?.message || 'Não foi possível concluir a operação.'
  return /PGRST205|does not exist|schema cache/i.test(message)
    ? 'A comunidade ainda precisa da atualização do banco de dados.'
    : message
}

function CommunityIcon({ name }) {
  const paths = {
    heart: <path d="M20.8 8.6c0 4.5-8.8 10-8.8 10s-8.8-5.5-8.8-10a4.6 4.6 0 0 1 8.8-1.9 4.6 4.6 0 0 1 8.8 1.9Z" />,
    message: <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" />,
    image: <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function CommunityPhoto({ post }) {
  const [url, setUrl] = useState(post.imageUrl || '')
  const [failed, setFailed] = useState(false)
  const retried = useRef(false)
  useEffect(() => {
    setUrl(post.imageUrl || ''); setFailed(false); retried.current = false
  }, [post.imageUrl, post.image_path])
  async function retry() {
    if (retried.current) { setFailed(true); return }
    retried.current = true
    try {
      const fresh = await api.photoUrl(post.image_path)
      if (!fresh || fresh === url) { setFailed(true); return }
      setUrl(fresh)
    } catch { setFailed(true) }
  }
  if (failed) return <p className="community-photo-error" role="status">Foto indisponível no momento.</p>
  if (!url) return <button type="button" className="community-photo-error" onClick={retry}>Carregar foto</button>
  return <img className="community-post-image" src={url} alt="Foto da publicação" loading="lazy" onError={retry} />
}

function PublishDialog({ body, setBody, photo, setPhoto, fileRef, busy, onClose, onSubmit, onError }) {
  const dialog = useRef(null)
  const [preview, setPreview] = useState('')
  useEffect(() => {
    const el = dialog.current
    el?.showModal()
    return () => { if (el?.open) el.close() }
  }, [])
  useEffect(() => {
    if (!photo) { setPreview(''); return undefined }
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])
  function choosePhoto(event) {
    const file = event.target.files?.[0]
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2097152)) {
      onError('A foto deve ser JPG, PNG ou WebP de até 2 MB.')
      event.target.value = ''; setPhoto(null)
    } else setPhoto(file || null)
  }
  return <dialog ref={dialog} className="community-dialog" onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
    <form onSubmit={onSubmit}>
      <header><h3>Criar publicação</h3><button type="button" className="community-icon-button" aria-label="Fechar" disabled={busy} onClick={onClose}><CommunityIcon name="close" /></button></header>
      <div className="community-publisher-identity"><span className="community-avatar">P</span><span><strong>Nova publicação</strong><small><CommunityIcon name="lock" /> Comunidade privada</small></span></div>
      <label className="community-body-label"><span className="sr-only">Mensagem</span><textarea autoFocus required maxLength={2000} placeholder="Compartilhe uma novidade com o grupo…" value={body} onChange={event => setBody(event.target.value)} /></label>
      {preview && <div className="community-preview"><img src={preview} alt="Prévia da foto" /><button type="button" aria-label="Remover foto" onClick={() => { setPhoto(null); if (fileRef.current) fileRef.current.value = '' }}><CommunityIcon name="close" /></button></div>}
      <div className="community-add-photo"><strong>Adicionar à publicação</strong><label title="Adicionar foto"><CommunityIcon name="image" /><span className="sr-only">Adicionar foto</span><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} /></label></div>
      <button className="community-primary" disabled={busy || !body.trim()}>{busy ? 'Publicando…' : 'Publicar'}</button>
    </form>
  </dialog>
}

function PostCard({ post, actor, owner, onChanged, onError }) {
  const [comments, setComments] = useState(null)
  const [comment, setComment] = useState('')
  const [report, setReport] = useState(null)
  const [reports, setReports] = useState(null)
  const [busy, setBusy] = useState(false)
  const liked = (post.community_likes || []).some(item => item.user_id === actor)
  const count = post.community_comments?.[0]?.count || 0
  const ownPost = post.author_id === actor

  async function run(action) {
    if (busy) return
    setBusy(true)
    try { await action() } catch (error) { onError(errorText(error)) } finally { setBusy(false) }
  }
  async function toggleComments() {
    if (comments !== null) { setComments(null); return }
    await run(async () => setComments(await api.comments(post.id)))
  }
  async function sendComment(event) {
    event.preventDefault()
    if (!comment.trim()) return
    await run(async () => {
      await api.comment(post.id, comment)
      setComment('')
      setComments(await api.comments(post.id))
      await onChanged()
    })
  }
  return (
    <article className="community-post">
      <header className="community-post-head">
        <span className="community-avatar" aria-hidden="true">{(post.author_label || 'P')[0].toUpperCase()}</span>
        <div><strong>{post.author_label}</strong><small>{new Date(post.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</small></div>
        <details className="community-post-menu">
          <summary aria-label="Opções da publicação"><CommunityIcon name="more" /></summary>
          <div onClick={event => { event.currentTarget.parentElement.open = false }}>
            {!ownPost && <button type="button" onClick={() => setReport(report === null ? '' : null)}>Denunciar</button>}
            {!ownPost && <button type="button" disabled={busy} onClick={() => { if (window.confirm('Bloquear este participante no seu feed?')) void run(async () => { await api.block(post.author_id); await onChanged() }) }}>Bloquear</button>}
            {(owner || ownPost) && <button type="button" disabled={busy} onClick={() => { if (window.confirm('Excluir esta publicação e seus comentários?')) void run(async () => { await api.deletePost(post); await onChanged() }) }}>Excluir</button>}
            {owner && <button type="button" disabled={busy} onClick={() => run(async () => setReports(reports === null ? await api.reports([post.id]) : null))}>Denúncias</button>}
          </div>
        </details>
      </header>
      <p className="community-post-body">{post.body}</p>
      {post.image_path && <CommunityPhoto post={post} />}
      <div className="community-actions">
        <button type="button" aria-pressed={liked} disabled={busy} onClick={() => run(async () => { await api.like(post.id, liked); await onChanged() })}><CommunityIcon name="heart" /> {liked ? 'Curtido' : 'Curtir'} · {post.community_likes?.length || 0}</button>
        <button type="button" onClick={toggleComments} disabled={busy}><CommunityIcon name="message" /> {comments !== null ? 'Fechar comentários' : 'Comentários'} · {count}</button>
      </div>
      {report !== null && <form className="community-inline-form" onSubmit={event => { event.preventDefault(); void run(async () => { await api.report(post.id, report); setReport(null) }) }}>
        <label>Motivo da denúncia<textarea required maxLength={500} value={report} onChange={event => setReport(event.target.value)} /></label>
        <button disabled={busy || !report.trim()}>Enviar denúncia</button>
      </form>}
      {reports !== null && <div className="community-comments"><strong>Denúncias recebidas</strong>{reports.length ? reports.map((r, i) => <p key={i}>{r.reason}</p>) : <p>Nenhuma denúncia.</p>}</div>}
      {comments !== null && <div className="community-comments">
        {comments.map(item => <div key={item.id}><strong>{item.author_label}</strong><p>{item.body}</p>
          {(owner || item.author_id === actor) && <button type="button" disabled={busy} onClick={() => run(async () => { await api.deleteComment(item.id); setComments(await api.comments(post.id)); await onChanged() })}>Excluir comentário</button>}
        </div>)}
        <form className="community-inline-form" onSubmit={sendComment}>
          <label>Comentar<textarea required maxLength={1000} value={comment} onChange={event => setComment(event.target.value)} /></label>
          <button disabled={busy || !comment.trim()}>Enviar comentário</button>
        </form>
      </div>}
    </article>
  )
}

function CommunityRanking({ ranking, reward, professional }) {
  if (professional) {
    const leaders = (ranking || []).filter(item => item.xp > 0).slice(0, 3)
    return <aside className="community-ranking" aria-label="Ranking dos participantes">
      <h3>Ranking dos alunos</h3><p>Maiores pontuações acumuladas na carteira.</p>
      {leaders.length ? <ol>{leaders.map(item => <li key={item.student.id}>
        <span className={`community-rank-place place-${item.position}`}>{item.position}</span>
        <span><strong>{item.student.name}</strong><small>{item.levelName}</small></span>
        <b>{item.xp.toLocaleString('pt-BR')} XP</b>
      </li>)}</ol> : <p>O ranking aparece quando houver XP registrado.</p>}
    </aside>
  }
  if (!reward) return null
  return <aside className="community-ranking" aria-label="Meu ranking de evolução">
    <h3>Meu ranking</h3><p>{reward.levelName}</p><strong>{reward.xp.toLocaleString('pt-BR')} XP</strong>
    <div className="community-rank-progress" role="progressbar" aria-label="Progresso do selo" aria-valuenow={reward.progress} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${reward.progress}%` }} /></div>
    <p>{reward.remainingXp ? `Faltam ${reward.remainingXp} XP para ${reward.nextLevelName}` : 'Selo máximo alcançado'}</p>
  </aside>
}

export default function CommunityWorkspace({ professional = false, students = [], ranking = [], reward = null }) {
  const actor = api.actorId()
  const [communities, setCommunities] = useState([])
  const [selected, setSelected] = useState('')
  const [members, setMembers] = useState([])
  const [posts, setPosts] = useState([])
  const [hasMore, setHasMore] = useState(false)
  const [name, setName] = useState('')
  const [body, setBody] = useState('')
  const [photo, setPhoto] = useState(null)
  const [composerOpen, setComposerOpen] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState('feed')
  const [brandingOpen, setBrandingOpen] = useState(false)
  const [brandLogo, setBrandLogo] = useState('')
  const [memberSearch, setMemberSearch] = useState('')
  const [memberPhotos, setMemberPhotos] = useState(null)
  const [blocks, setBlocks] = useState(null)
  const fileRef = useRef(null)
  const generation = useRef(0)
  const current = communities.find(item => item.id === selected)
  const owner = professional && current?.owner_id === actor

  useEffect(() => {
    if (!owner || tab !== 'members') return undefined
    let active = true
    const refresh = () => { void loadCoachAvatarState().then(result => { if (active) setMemberPhotos(result.studentUrls) }).catch(() => {}) }
    refresh(); window.addEventListener('focus', refresh)
    return () => { active = false; window.removeEventListener('focus', refresh) }
  }, [owner, tab])

  useEffect(() => {
    let active = true
    const load = () => {
      if (!current?.brand_logo_path) { setBrandLogo(''); return }
      void api.photoUrl(current.brand_logo_path).then(url => { if (active) setBrandLogo(url) }).catch(() => { if (active) setBrandLogo('') })
    }
    load()
    const timer = window.setInterval(load, 480000)
    return () => { active = false; window.clearInterval(timer) }
  }, [current?.brand_logo_path])

  const loadCommunities = useCallback(async () => {
    const rows = await api.communities()
    const visible = professional ? rows.filter(item => item.owner_id === api.actorId()) : rows
    setCommunities(visible)
    setSelected(previous => visible.some(item => item.id === previous) ? previous : visible[0]?.id || '')
  }, [professional])
  useEffect(() => {
    let active = true
    setLoading(true)
    if (!actor) { setError('Entre com sua conta para acessar a comunidade.'); setLoading(false); return undefined }
    loadCommunities().catch(e => { if (active) setError(errorText(e)) }).finally(() => { if (active) setLoading(false) })
    const refresh = () => { if (document.visibilityState === 'visible') void loadCommunities().catch(() => {}) }
    const timer = window.setInterval(refresh, 60000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh) }
  }, [actor, loadCommunities])

  const refreshFeed = useCallback(async () => {
    if (!selected) return
    const version = ++generation.current
    const result = await api.posts(selected)
    if (version !== generation.current) return
    setPosts(result.posts); setHasMore(result.hasMore)
  }, [selected])
  const refreshMembers = useCallback(async () => {
    if (selected && owner) setMembers((await api.members(selected)).map(item => item.student_id))
  }, [selected, owner])
  useEffect(() => {
    setPosts([]); setMembers([]); setHasMore(false); setBlocks(null); setTab('feed'); setMemberSearch(''); setBrandingOpen(false)
    if (!selected) return undefined
    let active = true
    let unsubscribe
    let timer
    const refresh = () => { if (active) void refreshFeed().catch(e => { if (active) setError(errorText(e)) }) }
    refresh()
    if (owner) void refreshMembers().catch(e => { if (active) setError(errorText(e)) })
    api.subscribe(selected, () => {
      clearTimeout(timer)
      timer = setTimeout(refresh, 500)
    }).then(stop => { if (active) unsubscribe = stop; else stop() }).catch(() => {})
    window.addEventListener('focus', refresh)
    return () => {
      active = false; generation.current++; clearTimeout(timer); unsubscribe?.()
      window.removeEventListener('focus', refresh)
    }
  }, [selected, owner, refreshFeed, refreshMembers])

  async function run(action) {
    if (busy) return
    setBusy(true); setError(''); setNotice('')
    try { await action() } catch (e) { setError(errorText(e)) } finally { setBusy(false) }
  }
  async function create(event) {
    event.preventDefault()
    if (!name.trim()) return
    await run(async () => { const row = await api.create(name); await loadCommunities(); setSelected(row.id); setName(''); setNotice('Comunidade criada. Adicione seus alunos ou pacientes.') })
  }
  async function publish(event) {
    event.preventDefault()
    if (!body.trim()) return
    await run(async () => {
      await api.publish(selected, body, photo)
      setBody(''); setPhoto(null); setComposerOpen(false); if (fileRef.current) fileRef.current.value = ''
      await refreshFeed(); setNotice('Publicação enviada.')
    })
  }
  async function toggleMember(id) {
    await run(async () => {
      if (members.includes(id)) await api.removeMember(selected, id)
      else await api.addMembers(selected, [id])
      await refreshMembers()
    })
  }
  async function addAll() {
    await run(async () => {
      await api.addMembers(selected, students.filter(s => !members.includes(s.id)).map(s => s.id))
      await refreshMembers(); setNotice('Vínculos atualizados.')
    })
  }
  async function more() {
    await run(async () => {
      const result = await api.posts(selected, posts.length)
      setPosts(previous => [...previous, ...result.posts.filter(p => !previous.some(old => old.id === p.id))])
      setHasMore(result.hasMore)
    })
  }
  return (
    <section className="community-workspace" aria-label="Comunidade privada">
      {!current && <header className="community-title"><h2>Comunidade</h2></header>}
      {error && <p className="community-error" role="alert">{error}</p>}
      {notice && <p className="community-notice" role="status">{notice}</p>}
      {loading ? <p role="status">Carregando comunidade…</p> : !current ? (
        professional ? <form className="community-compose" onSubmit={create}>
          <h3>Criar comunidade</h3><label>Nome da comunidade<input required maxLength={100} value={name} onChange={event => setName(event.target.value)} placeholder="Ex.: Equipe de acompanhamento" /></label>
          <button disabled={busy || !name.trim() || !actor}>Criar comunidade</button>
        </form> : <p className="community-empty">Você ainda não foi adicionado a uma comunidade. Seu profissional pode liberar o acesso.</p>
      ) : <>
        <header className="community-brand-band" style={{ backgroundColor: current.brand_color || '#08765A', color: contrastText(current.brand_color || '#08765A'), borderBottomColor: current.brand_accent || '#49E5BD' }}>
          <span className="community-brand-logo">{brandLogo ? <img src={brandLogo} alt="Logo da comunidade" /> : current.name.slice(0, 2).toUpperCase()}</span>
          <div className="community-brand-name"><h2>{current.name}</h2><span>Comunidade privada</span></div>
          {owner && <button type="button" onClick={() => { setError(''); setBrandingOpen(true) }}>Personalizar</button>}
        </header>
        {communities.length > 1 && <label>Comunidade<select value={selected} onChange={event => setSelected(event.target.value)}>{communities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
        <nav className="community-tabs" aria-label="Seções da comunidade">
          {[['feed', 'Publicações'], ...(owner ? [['members', 'Membros']] : []), ['blocked', 'Bloqueados']].map(([key, label]) =>
            <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => {
              setTab(key); setError(''); setNotice('')
              if (key === 'blocked') void run(async () => setBlocks(await api.blocks()))
            }}>{label}</button>)}
        </nav>
        {brandingOpen && <BrandingDialog current={current} logoUrl={brandLogo} busy={busy} saveError={error} onClose={() => setBrandingOpen(false)} onSave={(color, accent, file) => run(async () => {
          await api.saveBranding(selected, color, accent, file, current.brand_logo_path); await loadCommunities(); setBrandingOpen(false); setNotice('Identidade atualizada.')
        })} />}
        {tab === 'blocked' && <div className="community-compose"><h3>Participantes bloqueados</h3>{blocks === null ? <p>Carregando…</p> : blocks.length ? blocks.map(b => <button key={b.blocked_id} type="button" disabled={busy} onClick={() => run(async () => { await api.unblock(b.blocked_id); setBlocks(await api.blocks()); await refreshFeed() })}>Desbloquear {b.blocked_id.slice(0, 8)}</button>) : <p>Nenhum bloqueio ativo.</p>}</div>}
        {owner && tab === 'members' && <div className="community-compose">
          <div className="community-member-heading"><div><h3>Membros da comunidade</h3><p>Selecione alunos ou pacientes da sua carteira.</p></div><button type="button" disabled={busy || !students.some(s => !members.includes(s.id))} onClick={addAll}>Adicionar todos</button></div>
          <label>Buscar na carteira<input type="search" value={memberSearch} onChange={event => setMemberSearch(event.target.value)} placeholder="Nome do aluno ou paciente" /></label>
          <div className="community-members">{students.filter(s => (s.name || '').toLocaleLowerCase().includes(memberSearch.trim().toLocaleLowerCase())).map(student => <label key={student.id}>
            <MemberAvatar student={{ ...student, photo: memberPhotos ? memberPhotos.get(String(student.id)) || '' : student.photo }} /><span className="community-member-name">{student.name}<small>{members.includes(student.id) ? 'Na comunidade' : 'Na carteira'}</small></span>
            <input type="checkbox" aria-label={`Incluir ${student.name}`} checked={members.includes(student.id)} disabled={busy} onChange={() => toggleMember(student.id)} />
          </label>)}</div>
          {!students.length && <p>Cadastre alunos ou pacientes na carteira primeiro.</p>}
        </div>}
        {tab === 'feed' && <>
        <div className="community-composer">
          <div><span className="community-avatar" aria-hidden="true">P</span><button type="button" onClick={() => setComposerOpen(true)}>Compartilhe uma novidade com o grupo…</button></div>
          <button type="button" className="community-photo-launch" onClick={() => setComposerOpen(true)}><CommunityIcon name="image" /> Foto ou publicação</button>
        </div>
        {composerOpen && <PublishDialog body={body} setBody={setBody} photo={photo} setPhoto={setPhoto} fileRef={fileRef} busy={busy} onClose={() => setComposerOpen(false)} onSubmit={publish} onError={setError} />}
        <div className="community-content">
          <div className="community-feed">
            {posts.map(post => <PostCard key={post.id} post={post} actor={actor} owner={owner} onChanged={refreshFeed} onError={setError} />)}
            {!posts.length && <p className="community-empty">Nenhuma publicação ainda. Comece a conversa com uma mensagem.</p>}
            {hasMore && <button type="button" disabled={busy} onClick={more}>Carregar mais</button>}
          </div>
          <CommunityRanking ranking={ranking.filter(item => members.some(id => String(id) === String(item.student.id))).map((item, index) => ({ ...item, position: index + 1 }))} reward={reward} professional={professional} />
        </div>
        </>}
      </>}
    </section>
  )
}
