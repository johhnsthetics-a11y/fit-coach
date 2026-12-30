import { useCallback, useEffect, useRef, useState } from 'react'
import { communityApi as api, loadCoachAvatarState } from './supabaseApi'
import { SocialPost, SocialRanking, StoryStrip } from './CommunityTimeline'
import { MentionInput } from './CommunityMentions'
import CommunityBadge from './CommunityBadge'
import { relativeTime } from './communitySocial'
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

function CommunityDirectory({ communityId, ownerId, actor, avatars, ranking }) {
  const [people, setPeople] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(40)
  useEffect(() => {
    let active = true
    setPeople(null); setError(''); setLimit(40)
    void api.participants(communityId).then(rows => { if (active) setPeople(rows) })
      .catch(() => { if (active) setError('Não foi possível carregar os membros agora.') })
    return () => { active = false }
  }, [communityId, attempt])
  const normalize = value => (value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR')
  const rows = (people || []).map(person => ({
    ...person, name: avatars.get(person.user_id)?.name || person.name || 'Participante',
  })).filter(person => normalize(person.name).includes(normalize(search.trim())))
  return <section className="community-directory">
    <header className="community-member-heading"><div><h3>Membros da comunidade</h3>
      <p>Conheça os participantes deste grupo.</p></div>
      {people && <span className="community-directory-count">{people.length} membros</span>}
    </header>
    <label>Buscar membro<input type="search" placeholder="Buscar por nome" value={search} onChange={event => { setSearch(event.target.value); setLimit(40) }} /></label>
    {error ? <div role="alert"><p>{error}</p><button type="button" onClick={() => setAttempt(n => n + 1)}>Tentar novamente</button></div>
      : !people ? <p role="status">Carregando membros…</p>
      : !rows.length ? <p className="community-empty">{search.trim() ? 'Nenhum membro encontrado.' : 'Ainda não há membros disponíveis.'}</p>
      : <div className="community-directory-list">{rows.slice(0, limit).map(person => {
        const avatar = avatars.get(person.user_id)
        const rank = avatar?.studentId ? ranking.find(item => item.id === avatar.studentId && !item.is_hidden) : null
        return <article className="community-directory-person" key={person.user_id}>
          <MemberAvatar student={{ name: person.name, photo: avatar?.url }} />
          <div className="community-member-name"><strong>{person.name}{person.user_id === actor ? ' · Você' : ''}</strong>
            {person.user_id === ownerId ? <small>Profissional responsável</small>
              : rank ? <CommunityBadge xp={rank.xp} /> : <small>Membro</small>}
          </div>
        </article>
      })}</div>}
    {rows.length > limit && <button type="button" onClick={() => setLimit(n => n + 40)}>Mostrar mais</button>}
  </section>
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


function PublishDialog({ body, setBody, photo, setPhoto, fileRef, busy, onClose, onSubmit, onError, participants, invitees, setInvitees, mentions, setMentions, avatars }) {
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
      <div className="community-body-label"><MentionInput multiline autoFocus required aria-label="Mensagem" maxLength={2000} placeholder="Compartilhe uma novidade com o grupo… Use @ para marcar." value={body} onChange={setBody} ids={mentions} onIdsChange={setMentions} participants={participants} avatars={avatars} /></div>
      {preview && <div className="community-preview"><img src={preview} alt="Prévia da foto" /><button type="button" aria-label="Remover foto" onClick={() => { setPhoto(null); if (fileRef.current) fileRef.current.value = '' }}><CommunityIcon name="close" /></button></div>}
      <div className="community-add-photo"><strong>Adicionar à publicação</strong><label title="Adicionar foto"><CommunityIcon name="image" /><span className="sr-only">Adicionar foto</span><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} /></label></div>
      {photo && participants.length > 0 && <fieldset className="community-collab-picker">
        <legend>Convidar para colaboração</legend>
        <small>Os nomes aparecem juntos depois que cada pessoa aceitar.</small>
        {participants.map(person => <label key={person.user_id}>
          <span>{person.name}</span>
          <input type="checkbox" checked={invitees.includes(person.user_id)}
            disabled={!invitees.includes(person.user_id) && invitees.length >= 5}
            onChange={event => setInvitees(current => event.target.checked ? [...current, person.user_id] : current.filter(id => id !== person.user_id))} />
        </label>)}
      </fieldset>}
      <button className="community-primary" disabled={busy || !body.trim()}>{busy ? 'Publicando…' : 'Publicar'}</button>
    </form>
  </dialog>
}


export default function CommunityWorkspace({ professional = false, students = [], onActivityChanged }) {
  const actor = api.actorId()
  const [communities, setCommunities] = useState([])
  const [selected, setSelected] = useState('')
  const [members, setMembers] = useState([])
  const [posts, setPosts] = useState([])
  const [hasMore, setHasMore] = useState(false)
  const [name, setName] = useState('')
  const [body, setBody] = useState('')
  const [photo, setPhoto] = useState(null)
  const [participants, setParticipants] = useState([])
  const [invitees, setInvitees] = useState([])
  const [mentions, setMentions] = useState([])
  const [collabInbox, setCollabInbox] = useState([])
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
  const [socialRanking, setSocialRanking] = useState([])
  const [replyInbox, setReplyInbox] = useState([])
  const [replyEnabled, setReplyEnabled] = useState(null)
  const [replyError, setReplyError] = useState('')
  const [openReplyPost, setOpenReplyPost] = useState('')
  const [avatars, setAvatars] = useState(new Map())
  const [suspensions, setSuspensions] = useState([])
  const sentinel = useRef(null)
  const pullStart = useRef(null)
  const fileRef = useRef(null)
  const generation = useRef(0)
  const loadedCount = useRef(10)
  const current = communities.find(item => item.id === selected)
  const owner = professional && current?.owner_id === actor
  useEffect(() => {
    if (!selected) return undefined
    let active = true
    let pending = false
    let lastRefresh = 0
    const refresh = () => {
      if (!active || pending || !navigator.onLine || document.visibilityState === 'hidden'
        || Date.now() - lastRefresh < 60000) return
      pending = true
      lastRefresh = Date.now()
      void api.replyNotifications(selected).then(rows => {
        if (active) { setReplyInbox(rows); setReplyError('') }
      }).catch(() => {
        if (active) setReplyError('Avisos de respostas indisponíveis no momento.')
      }).finally(() => { pending = false })
    }
    setReplyInbox([]); setReplyError('')
    refresh()
    const timer = window.setInterval(refresh, 300000)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', refresh); window.removeEventListener('online', refresh) }
  }, [selected])
  useEffect(() => {
    if (tab !== 'settings' || !selected) return undefined
    let active = true
    setReplyEnabled(null)
    void api.replyPreference().then(value => { if (active) setReplyEnabled(value) })
      .catch(() => { if (active) setReplyError('Não foi possível carregar a preferência de respostas.') })
    return () => { active = false }
  }, [selected, tab])
  useEffect(() => {
    if (!selected) return undefined
    let active = true
    const load = () => {
      void api.collaborationInbox(selected).then(rows => { if (active) setCollabInbox(rows) }).catch(() => {})
    }
    load()
    window.addEventListener('focus', load)
    return () => { active = false; window.removeEventListener('focus', load) }
  }, [selected])
  useEffect(() => {
    if (!selected || !composerOpen) return undefined
    let active = true
    void api.participants(selected).then(rows => {
      if (active) setParticipants(rows.filter(row => row.user_id !== actor).map(row => ({ ...row, name: avatars.get(row.user_id)?.name || row.name })))
    }).catch(() => { if (active) setParticipants([]) })
    return () => { active = false }
  }, [selected, composerOpen, actor, avatars])
  const handlePostChanged = async (activityChanged = false) => {
    if (activityChanged) {
      if (onActivityChanged) void onActivityChanged().catch(() => {})
      void refreshRanking().catch(() => {})
    }
    try { await refreshFeed() } catch (error) { setError(errorText(error)) }
  }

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
    let lastRefresh = 0
    let pending = false
    setLoading(true)
    if (!actor) { setError('Entre com sua conta para acessar a comunidade.'); setLoading(false); return undefined }
    loadCommunities().catch(e => { if (active) setError(errorText(e)) }).finally(() => { if (active) setLoading(false) })
    const refresh = () => {
      if (!active || pending || document.visibilityState !== 'visible' || Date.now() - lastRefresh < 30000) return
      pending = true; lastRefresh = Date.now()
      void loadCommunities().catch(() => {}).finally(() => { pending = false })
    }
    lastRefresh = Date.now()
    const timer = window.setInterval(refresh, 300000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh) }
  }, [actor, loadCommunities])

  const refreshFeed = useCallback(async () => {
    if (!selected) return
    const version = ++generation.current
    const refreshed = []
    let result
    do {
      result = await api.posts(selected, refreshed.length)
      if (version !== generation.current) return
      refreshed.push(...result.posts)
    } while (result.hasMore && refreshed.length < loadedCount.current && result.posts.length)
    if (version !== generation.current) return
    setPosts(refreshed); setHasMore(result.hasMore)
  }, [selected])
  const refreshRanking = useCallback(async () => {
    if (!selected) return
    setSocialRanking(await api.socialRanking(selected))
  }, [selected])
  const refreshMembers = useCallback(async () => {
    if (selected && owner) setMembers((await api.members(selected)).map(item => item.student_id))
  }, [selected, owner])
  useEffect(() => {
    loadedCount.current = 10
    setPosts([]); setMembers([]); setSocialRanking([]); setAvatars(new Map()); setHasMore(false); setBlocks(null); setTab('feed'); setMemberSearch(''); setBrandingOpen(false)
    if (!selected) return undefined
    let active = true
    let unsubscribe
    let timer
    let refreshing = false
    let queued = false
    let inboxChanged = false
    const refresh = () => {
      if (!active || document.visibilityState === 'hidden') return
      if (refreshing) { queued = true; return }
      refreshing = true
      void refreshFeed().catch(e => { if (active) setError(errorText(e)) }).finally(() => {
        refreshing = false
        if (queued && active) { queued = false; refresh() }
      })
    }
    refresh()
    void refreshRanking().catch(e => { if (active) setError(errorText(e)) })
    let avatarPending = false
    let lastAvatarLoad = 0
    const loadAvatars = () => {
      if (!active || avatarPending || document.visibilityState === 'hidden' || Date.now() - lastAvatarLoad < 30000) return
      avatarPending = true; lastAvatarLoad = Date.now()
      void api.socialAvatars(selected).then(map => { if (active) setAvatars(map) }).catch(() => {}).finally(() => { avatarPending = false })
    }
    loadAvatars()
    const avatarTimer = window.setInterval(loadAvatars, 240000)
    window.addEventListener('focus', loadAvatars)
    if (owner) void refreshMembers().catch(e => { if (active) setError(errorText(e)) })
    api.subscribe(selected, event => {
      inboxChanged ||= event?.eventType === 'INSERT'
      clearTimeout(timer)
      timer = setTimeout(() => {
        refresh()
        if (inboxChanged) {
          inboxChanged = false
          void api.collaborationInbox(selected).then(rows => { if (active) setCollabInbox(rows) }).catch(() => {})
        }
      }, 1500)
    }).then(stop => { if (active) unsubscribe = stop; else stop() }).catch(() => {})
    window.addEventListener('focus', refresh)
    return () => {
      active = false; generation.current++; clearTimeout(timer); window.clearInterval(avatarTimer); unsubscribe?.()
      window.removeEventListener('focus', loadAvatars)
      window.removeEventListener('focus', refresh)
    }
  }, [selected, owner, refreshFeed, refreshMembers, refreshRanking])

  useEffect(() => {
    if (!selected || tab !== 'ranking') return
    void refreshRanking().catch(e => setError(errorText(e)))
  }, [selected, tab, refreshRanking])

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
      await api.publish(selected, body, photo, photo ? invitees : [], mentions)
      setBody(''); setPhoto(null); setInvitees([]); setMentions([]); setComposerOpen(false); if (fileRef.current) fileRef.current.value = ''
      await handlePostChanged(true); setNotice('Publicação enviada.')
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
      loadedCount.current = Math.max(10, posts.length + result.posts.length)
      setPosts(previous => [...previous, ...result.posts.filter(p => !previous.some(old => old.id === p.id))])
      setHasMore(result.hasMore)
    })
  }
  useEffect(() => {
    if (!hasMore || tab !== 'feed' || !sentinel.current || !('IntersectionObserver' in window)) return undefined
    const observer = new IntersectionObserver(entries => { if (entries[0]?.isIntersecting && !busy) void more() }, { rootMargin: '180px' })
    observer.observe(sentinel.current)
    return () => observer.disconnect()
  }, [hasMore, tab, busy, posts.length])
  const ranked = socialRanking.map(row => ({ ...row, photo: avatars.get(row.id)?.url || '' }))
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
        <header className="community-brand-band social-brand-header">
          <div className="community-brand-name"><h2>{current.name}</h2><span>Comunidade privada</span></div>
          {owner && <button type="button" onClick={() => { setError(''); setBrandingOpen(true) }}>Personalizar</button>}
          <span className="community-brand-logo" style={{ backgroundColor: current.brand_color || '#08765A', color: contrastText(current.brand_color || '#08765A'), borderColor: current.brand_accent || '#49E5BD' }}>{brandLogo ? <img src={brandLogo} alt="Logo da comunidade" /> : current.name.slice(0, 2).toUpperCase()}</span>
        </header>
        {communities.length > 1 && <label>Comunidade<select value={selected} onChange={event => setSelected(event.target.value)}>{communities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
        <nav className="community-tabs" aria-label="Seções da comunidade">
          {[['feed', 'Publicações'], ['ranking', 'Ranking'], ['members', 'Membros'], ['activity', 'Atividade'], ['settings', 'Configurações']].map(([key, label]) =>
            <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => {
              setTab(key); setError(''); setNotice('')
              if (key === 'settings') void run(async () => {
                setBlocks(await api.blocks())
                if (owner) setSuspensions(await api.suspensions(selected))
              })
              if (key === 'activity' && replyInbox.some(item => !item.read_at)) void run(async () => {
                await api.readReplyNotifications(selected)
                setReplyInbox(items => items.map(item => ({ ...item, read_at: item.read_at || new Date().toISOString() })))
              })
            }}>{label}{key === 'activity' && replyInbox.some(item => !item.read_at) ? ' •' : ''}</button>)}
        </nav>
        {brandingOpen && <BrandingDialog current={current} logoUrl={brandLogo} busy={busy} saveError={error} onClose={() => setBrandingOpen(false)} onSave={(color, accent, file) => run(async () => {
          await api.saveBranding(selected, color, accent, file, current.brand_logo_path); await loadCommunities(); setBrandingOpen(false); setNotice('Identidade atualizada.')
        })} />}
        {tab === 'settings' && <div className="community-compose"><h3>Configurações da comunidade</h3>
          {replyEnabled !== null && <label className="community-reply-toggle"><input type="checkbox" checked={replyEnabled} disabled={busy} onChange={event => {
            const enabled = event.target.checked
            void run(async () => { setReplyEnabled(await api.replyPreference(enabled)) })
          }} /> Avisar sobre respostas na comunidade</label>}
          {replyError && <p role="status">{replyError}</p>}
          {!owner && <button type="button" disabled={busy} onClick={() => run(async () => { await api.setRankingVisibility(selected, Boolean(socialRanking.find(r => r.is_self)?.is_hidden)); await refreshRanking() })}>{socialRanking.find(r => r.is_self)?.is_hidden ? 'Participar do ranking' : 'Ocultar meu perfil do ranking'}</button>}
          <h3>Participantes bloqueados</h3>{blocks === null ? <p>Carregando…</p> : blocks.length ? blocks.map(b => <button key={b.blocked_id} type="button" disabled={busy} onClick={() => run(async () => { await api.unblock(b.blocked_id); setBlocks(await api.blocks()); await refreshFeed() })}>Desbloquear {b.blocked_id.slice(0, 8)}</button>) : <p>Nenhum bloqueio ativo.</p>}</div>}
        {tab === 'settings' && owner && suspensions.length > 0 && <div className="community-compose"><h3>Participantes suspensos</h3>{suspensions.map(s => <button key={s.student_id} type="button" disabled={busy} onClick={() => run(async () => { await api.restoreMember(selected, s.student_id); setSuspensions(await api.suspensions(selected)); await refreshRanking() })}>Restaurar {students.find(item => item.id === s.student_id)?.name || 'participante'}</button>)}</div>}
        {tab === 'ranking' && <SocialRanking entries={ranked.filter(r => !r.is_hidden)} selfId={socialRanking.find(r => r.is_self)?.id} onClose={() => setTab('feed')} />}
        {!owner && tab === 'members' && <CommunityDirectory key={selected} communityId={selected} ownerId={current.owner_id} actor={actor} avatars={avatars} ranking={socialRanking} />}
        {owner && tab === 'members' && <div className="community-compose">
          <div className="community-member-heading"><div><h3>Membros da comunidade</h3><p>Selecione alunos ou pacientes da sua carteira.</p></div><button type="button" disabled={busy || !students.some(s => !members.includes(s.id))} onClick={addAll}>Adicionar todos</button></div>
          <label>Buscar na carteira<input type="search" value={memberSearch} onChange={event => setMemberSearch(event.target.value)} placeholder="Nome do aluno ou paciente" /></label>
          <div className="community-members">{students.filter(s => (s.name || '').toLocaleLowerCase().includes(memberSearch.trim().toLocaleLowerCase())).map(student => <label key={student.id}>
            <MemberAvatar student={{ ...student, photo: memberPhotos ? memberPhotos.get(String(student.id)) || '' : student.photo }} /><span className="community-member-name">{student.name}<small>{members.includes(student.id) ? 'Na comunidade' : 'Na carteira'}</small></span>
            <input type="checkbox" aria-label={`Incluir ${student.name}`} checked={members.includes(student.id)} disabled={busy} onChange={() => toggleMember(student.id)} />
          </label>)}</div>
          {!students.length && <p>Cadastre alunos ou pacientes na carteira primeiro.</p>}
        </div>}
        {tab === 'activity' && <section className="community-compose"><h3>Respostas para você</h3>
          {replyError ? <p role="status">{replyError}</p> : replyInbox.length ? replyInbox.map(item =>
            <button type="button" className="community-reply-event" key={item.comment_id} disabled={busy} onClick={() => run(async () => {
              const post = await api.postForReply(selected, item.post_id)
              setPosts(rows => [post, ...rows.filter(row => row.id !== post.id)])
              setOpenReplyPost(post.id); setTab('feed')
            })}><strong>Nova resposta na comunidade</strong><small>{relativeTime(item.created_at)} · Abrir comentários</small></button>)
            : <p>Nenhuma resposta por enquanto.</p>}
          <button type="button" onClick={() => setTab('feed')}>Voltar às publicações</button>
        </section>}
        {tab === 'feed' && <>
        <StoryStrip entries={ranked.filter(r => !r.is_hidden).map((r, index) => ({ ...r, position: index + 1 }))} selfId={socialRanking.find(r => r.is_self)?.id} onRanking={() => setTab('ranking')} />
        <div className="community-composer">
          <div><span className="community-avatar" aria-hidden="true">{owner ? 'P' : 'V'}</span><button type="button" onClick={() => setComposerOpen(true)}>Como foi o treino hoje?</button></div>
          <button type="button" className="community-photo-launch" aria-label="Criar publicação com foto" onClick={() => setComposerOpen(true)}><CommunityIcon name="image" /></button>
        </div>
        {collabInbox.length > 0 && <section className="community-compose">
          <h3>Convites para colaboração</h3>
          {collabInbox.map(item => <div key={item.post_id}>
            <p>{item.author_label} convidou você para uma foto: {item.body}</p>
            {[[true, 'Aceitar'], [false, 'Recusar']].map(([accept, label]) => <button key={label} type="button" disabled={busy} onClick={() => run(async () => {
              await api.respondCollaboration(item.post_id, accept)
              setCollabInbox(rows => rows.filter(row => row.post_id !== item.post_id))
              await handlePostChanged()
            })}>{label}</button>)}
          </div>)}
        </section>}
        {composerOpen && <PublishDialog body={body} setBody={setBody} photo={photo} setPhoto={value => { setPhoto(value); if (!value) setInvitees([]) }} fileRef={fileRef} busy={busy} participants={participants} avatars={avatars} invitees={invitees} setInvitees={setInvitees} mentions={mentions} setMentions={setMentions} onClose={() => setComposerOpen(false)} onSubmit={publish} onError={setError} />}
        <div className="community-content" onTouchStart={event => { pullStart.current = window.scrollY <= 0 ? event.touches[0].clientY : null }} onTouchEnd={event => {
          if (pullStart.current !== null && event.changedTouches[0].clientY - pullStart.current > 90) { void refreshFeed().catch(e => setError(errorText(e))); void refreshRanking().catch(() => {}) }
          pullStart.current = null
        }}>
          <div className="community-feed">
            {posts.map(post => <SocialPost key={post.id} post={{ ...post, avatar_url: avatars.get(post.author_id)?.url, author_label: avatars.get(post.author_id)?.name || post.author_label }} actor={actor} owner={owner} avatars={avatars} initialCommentsOpen={openReplyPost === post.id} onCommentsClose={() => setOpenReplyPost('')} onChanged={handlePostChanged} onError={setError} />)}
            {!posts.length && <p className="community-empty">Nenhuma publicação ainda. Comece a conversa com uma mensagem.</p>}
            {hasMore && <div ref={sentinel}><button type="button" disabled={busy} onClick={more}>Carregar mais</button></div>}
          </div>
        </div>
        </>}
      </>}
    </section>
  )
}
