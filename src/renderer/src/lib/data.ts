import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react'
import type { ChangeScope } from '@shared/contract'
import { errorMessage } from './errors'

export interface DataState<T> {
  /** The last successful result. It is kept while a new request runs, so nothing flickers on reload. */
  data: T | undefined
  /** True while a request is running. Show a skeleton only when `loading && data === undefined`. */
  loading: boolean
  /** pt-BR message of the last failure, or null. */
  error: string | null
  /** Runs the fetcher again now. */
  reload: () => void
}

/**
 * Loads data through window.api and keeps it fresh.
 * - runs when mounted and whenever `deps` change (like useEffect deps);
 * - runs again when the main process reports a change in one of `scopes` (or in 'all');
 * - ignores answers of requests that were superseded.
 */
export function useData<T>(fetcher: () => Promise<T>, deps: DependencyList = [], scopes: readonly ChangeScope[] = []): DataState<T> {
  // `gen` is the deps generation the data belongs to: after deps change (another month, another filter) a failed
  // request must not leave the old answer on screen as if it were the new one.
  const [state, setState] = useState<{ data: T | undefined; gen: number; loading: boolean; error: string | null }>({ data: undefined, gen: 0, loading: true, error: null })
  const depsGen = useRef(0)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const scopesRef = useRef(scopes)
  scopesRef.current = scopes
  const latest = useRef(0)

  const run = useCallback(() => {
    const id = ++latest.current
    setState((s) => (s.loading && s.error === null ? s : { ...s, loading: true, error: null }))
    fetcherRef.current().then(
      (data) => { if (id === latest.current) setState({ data, gen: depsGen.current, loading: false, error: null }) },
      (err: unknown) => {
        if (id === latest.current) setState((s) => ({ data: s.gen === depsGen.current ? s.data : undefined, gen: s.gen, loading: false, error: errorMessage(err) }))
      },
    )
  }, [])

  useEffect(() => {
    depsGen.current++
    run()
    return () => { latest.current++ }
  }, [run, ...deps])

  useEffect(
    () => window.api.onChanged((scope) => { if (scope === 'all' || scopesRef.current.includes(scope)) run() }),
    [run],
  )

  return { data: state.data, loading: state.loading, error: state.error, reload: run }
}
