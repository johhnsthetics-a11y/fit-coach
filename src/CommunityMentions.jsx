import { useRef, useState } from 'react'

export function MentionInput({ value, onChange, ids, onIdsChange, participants, avatars, multiline = false, ...props }) {
  const input = useRef(null)
  const [query, setQuery] = useState(null)
  const [active, setActive] = useState(0)
  const matches = query ? participants.filter(p => p.name.toLocaleLowerCase().includes(query.term.toLocaleLowerCase())).slice(0, 6) : []
  function change(event) {
    const next = event.target.value
    const end = event.target.selectionStart ?? next.length
    const match = next.slice(0, end).match(/(?:^|\s)@([\p{L}\p{N}_.-]*)$/u)
    setQuery(match ? { start: end - match[1].length - 1, end, term: match[1] } : null)
    setActive(0)
    onChange(next)
    onIdsChange(ids.filter(id => {
      const person = participants.find(p => p.user_id === id)
      return person && next.includes('@' + person.name)
    }))
  }
  function choose(person) {
    if (!query) return
    const tag = '@' + person.name + ' '
    const next = value.slice(0, query.start) + tag + value.slice(query.end)
    const cursor = query.start + tag.length
    onChange(next)
    onIdsChange([...new Set([...ids, person.user_id])].slice(0, 10))
    setQuery(null)
    requestAnimationFrame(() => { input.current?.focus(); input.current?.setSelectionRange(cursor, cursor) })
  }
  const Field = multiline ? 'textarea' : 'input'
  return <div className="community-mention-field">
    <Field {...props} ref={input} value={value} onChange={change} onKeyDown={event => {
      if (!matches.length) return
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setQuery(null) }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault(); setActive(i => (i + (event.key === 'ArrowDown' ? 1 : matches.length - 1)) % matches.length)
      }
      if (event.key === 'Enter' || event.key === 'Tab') { event.preventDefault(); choose(matches[active] || matches[0]) }
    }} />
    {matches.length > 0 && <div className="community-mention-options" aria-label="Sugestões de membros">
      {matches.map((person, index) => <button type="button" key={person.user_id} className={index === active ? 'is-active' : ''}
        onMouseDown={event => event.preventDefault()} onClick={() => choose(person)}>
        <span className="community-mention-avatar">{avatars?.get(person.user_id)?.url
          ? <img src={avatars.get(person.user_id).url} alt="" /> : person.name.slice(0, 1).toUpperCase()}</span>{person.name}
      </button>)}
    </div>}
  </div>
}

export function MentionText({ text = '', ids = [], avatars }) {
  const names = ids.map(id => avatars?.get(id)?.name).filter(Boolean).sort((a, b) => b.length - a.length)
  if (!names.length) return text
  const parts = []
  let cursor = 0
  while (cursor < text.length) {
    const at = text.indexOf('@', cursor)
    if (at < 0) { parts.push(text.slice(cursor)); break }
    const name = names.find(n => text.startsWith('@' + n, at))
    parts.push(text.slice(cursor, at))
    if (!name) { parts.push('@'); cursor = at + 1; continue }
    parts.push(<strong className="community-mention" key={at}>@{name}</strong>)
    cursor = at + name.length + 1
  }
  return parts
}
