import { useCallback, useMemo, useSyncExternalStore } from 'react'

export const SECTIONS = ['inicio', 'financas', 'economias', 'sites', 'config'] as const
export type Section = (typeof SECTIONS)[number]
/** 'kit' is the hidden component gallery (#/kit). It is not in the dock. */
export type RouteName = Section | 'kit'

/**
 * The gallery shows made-up figures, so it exists only in development (`npm run dev`) and in renderer-only builds made
 * with VITE_KIT=1 (shots:ui). In the app's own build this is false, #/kit is an unknown route and the gallery is left out.
 */
export const KIT_ENABLED: boolean = import.meta.env.DEV || import.meta.env.VITE_KIT === '1'

export interface Route {
  /** Unknown hashes resolve to 'inicio'. */
  section: RouteName
  /** False when the hash did not name a known section (the shell then rewrites it to #/inicio). */
  known: boolean
  /** Query parameters of the hash, for example { tab: 'lucros', id: '9' } for #/financas?tab=lucros&id=9. */
  params: Readonly<Record<string, string>>
  hash: string
}

const ROUTE_EVENT = 'app:routechange'

function subscribe(callback: () => void): () => void {
  window.addEventListener('hashchange', callback)
  window.addEventListener(ROUTE_EVENT, callback)
  return () => {
    window.removeEventListener('hashchange', callback)
    window.removeEventListener(ROUTE_EVENT, callback)
  }
}

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '')
  const [path = '', query = ''] = raw.split('?')
  const name = (path.split('/')[0] ?? '').toLowerCase()
  const known = (name === 'kit' && KIT_ENABLED) || (SECTIONS as readonly string[]).includes(name)
  const params: Record<string, string> = {}
  new URLSearchParams(query).forEach((value, key) => { params[key] = value })
  return { section: known ? (name as RouteName) : 'inicio', known, params, hash }
}

/** Builds a hash such as "#/financas?tab=lucros". Empty and undefined values are left out. */
export function routeHref(section: RouteName, params?: Record<string, string | number | null | undefined>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== null && value !== undefined && value !== '') query.set(key, String(value))
  }
  const text = query.toString()
  return `#/${section}${text ? `?${text}` : ''}`
}

function normalise(target: string): string {
  if (target.startsWith('#')) return target
  return target.startsWith('/') ? `#${target}` : `#/${target}`
}

/** Goes to a hash route ("#/sites?novo=1", "/sites" and "sites" all work). With replace the history entry is replaced. */
export function navigate(target: string, options: { replace?: boolean } = {}): void {
  const hash = normalise(target)
  if (hash === window.location.hash) return
  if (options.replace) {
    window.history.replaceState(null, '', hash)
    window.dispatchEvent(new Event(ROUTE_EVENT))
  } else {
    window.location.hash = hash
  }
}

/** Sets (or, with null, removes) one query parameter of the current route, keeping the others. Replaces the history entry by default. */
export function setRouteParam(key: string, value: string | number | null, options: { replace?: boolean } = {}): void {
  const route = parseHash(window.location.hash)
  const params: Record<string, string> = { ...route.params }
  if (value === null || value === '') delete params[key]
  else params[key] = String(value)
  navigate(routeHref(route.section, params), { replace: options.replace ?? true })
}

export interface RouteApi extends Route {
  /** Updates one query parameter without leaving the page. null removes it. Replaces the history entry unless { replace: false }. */
  setParam(key: string, value: string | number | null, options?: { replace?: boolean }): void
  /** Removes one query parameter. */
  clearParam(key: string): void
  navigate: typeof navigate
}

/** The current route. Re-renders when the hash changes. */
export function useRoute(): RouteApi {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => '')
  const route = useMemo(() => parseHash(hash), [hash])
  const clearParam = useCallback((key: string) => setRouteParam(key, null), [])
  return useMemo(() => ({ ...route, setParam: setRouteParam, clearParam, navigate }), [route, clearParam])
}
