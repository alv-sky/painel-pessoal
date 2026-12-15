import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { CalendarClock, Globe, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react'
import type { SearchResult } from '@shared/contract'
import { navigate } from '@/lib/router'
import { Spinner } from '@/ui/Spinner'
import { useEscapeLayer } from '@/ui/useOverlay'

const GROUPS: ReadonlyArray<{ type: SearchResult['type']; label: string; icon: LucideIcon }> = [
  { type: 'site', label: 'Sites', icon: Globe },
  { type: 'lucro', label: 'Lucros', icon: TrendingUp },
  { type: 'despesa', label: 'Despesas', icon: TrendingDown },
  { type: 'fixa', label: 'Despesas fixas', icon: CalendarClock },
]

type Status = 'idle' | 'loading' | 'done' | 'error'

/** Search pill of the top bar. Ctrl+K focuses it; results are grouped, arrow keys and Enter work, Escape closes. */
export function SearchBox() {
  const listId = useId()
  const input = useRef<HTMLInputElement>(null)
  const latest = useRef(0)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [status, setStatus] = useState<Status>('idle')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        // A dialog is open: keep the focus inside it (the search box is behind the backdrop).
        if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
        event.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Debounced search; answers of older queries are ignored.
  useEffect(() => {
    const text = query.trim()
    const id = ++latest.current
    // Drop the old results at once: Enter must never open an answer to the previous query.
    setResults([])
    if (!text) { setStatus('idle'); return }
    setStatus('loading')
    const timer = window.setTimeout(() => {
      window.api.data.search(text).then(
        (found) => { if (id === latest.current) { setResults(found); setActive(0); setStatus('done') } },
        () => { if (id === latest.current) { setResults([]); setStatus('error') } },
      )
    }, 200)
    return () => window.clearTimeout(timer)
  }, [query])

  const groups = useMemo(
    () => GROUPS.map((group) => ({ ...group, items: results.filter((result) => result.type === group.type) })).filter((group) => group.items.length > 0),
    [results],
  )
  const flat = useMemo(() => groups.flatMap((group) => group.items), [groups])
  const showPopup = open && query.trim() !== ''
  useEscapeLayer(showPopup, () => setOpen(false))

  useEffect(() => {
    if (showPopup) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [active, showPopup, listId])

  const choose = (result: SearchResult) => {
    navigate(result.route)
    setQuery('')
    setOpen(false)
    input.current?.blur()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      if (flat.length === 0) return
      setActive((value) => (value + (event.key === 'ArrowDown' ? 1 : -1) + flat.length) % flat.length)
    } else if (event.key === 'Enter') {
      const picked = flat[active]
      if (showPopup && status === 'done' && picked) { event.preventDefault(); choose(picked) }
    } else if (event.key === 'Escape') {
      setQuery('')
      input.current?.blur()
    }
  }

  let index = -1
  return (
    <div className="gd-ask-wrap">
      <div className="gd-ask">
        <span className="gd-orb" aria-hidden="true" />
        <input
          ref={input}
          type="search"
          role="combobox"
          aria-label="Buscar"
          aria-expanded={showPopup}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showPopup && flat.length > 0 ? `${listId}-${active}` : undefined}
          placeholder="Buscar sites, clientes e lançamentos"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => { setQuery(event.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
        {query === '' ? <kbd className="gd-kbd" aria-hidden="true">Ctrl K</kbd> : null}
      </div>

      {showPopup ? (
        <div id={listId} role="listbox" aria-label="Resultados da busca" className="gd-pop gd-search-pop">
          {flat.length === 0 ? (
            <p className="gd-pop-note" role="status">
              {status === 'loading' || status === 'idle' ? <><Spinner /> Buscando…</>
                : status === 'error' ? 'Não foi possível buscar agora. Tente de novo.'
                : `Nada encontrado para “${query.trim()}”.`}
            </p>
          ) : groups.map((group) => (
            <div key={group.type} role="group" aria-label={group.label}>
              <div className="gd-pop-group" aria-hidden="true">{group.label}</div>
              {group.items.map((result) => {
                const position = ++index
                const Icon = group.icon
                return (
                  <div
                    key={`${result.type}-${result.id}`}
                    id={`${listId}-${position}`}
                    role="option"
                    aria-selected={position === active}
                    className="gd-pop-item"
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => setActive(position)}
                    onClick={() => choose(result)}
                  >
                    <span aria-hidden="true"><Icon /></span>
                    <div>
                      <strong>{result.title}</strong>
                      <small>{result.subtitle}</small>
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
