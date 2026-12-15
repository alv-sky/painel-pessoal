import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { DEFAULT_SETTINGS, type Settings, type SettingsPatch } from '@shared/contract'
import { errorMessage } from './errors'
import { useToast } from './toast'

export interface SettingsApi {
  /** DEFAULT_SETTINGS until the first load finishes. */
  settings: Settings
  /** True until the first load finishes. */
  loading: boolean
  /**
   * Applies the patch to the screen at once (optimistic), then saves it. Resolves true when saved.
   * When saving fails the screen goes back to the last saved settings and an error toast is shown.
   */
  update(patch: SettingsPatch): Promise<boolean>
  /** Adopts settings returned by another call (for example chooseBackgroundImage) without waiting for the change event. */
  replace(next: Settings): void
  refetch(): Promise<void>
}

const SettingsContext = createContext<SettingsApi | null>(null)

/** A copy, so a settings object mutated in place by a test double still counts as a new state for React. */
function snapshot(settings: Settings): Settings {
  return { ...settings, background: { ...settings.background } }
}

function merge(current: Settings, patch: SettingsPatch): Settings {
  const { background, ...rest } = patch
  return { ...current, ...rest, background: { ...current.background, ...background } }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)
  const saved = useRef<Settings>(DEFAULT_SETTINGS) // last settings confirmed by main
  const pending = useRef(0) // updates in flight: while there are any, server answers must not overwrite the screen
  const queue = useRef<Promise<unknown>>(Promise.resolve()) // saves run one after another, in order

  const refetch = useCallback(async () => {
    try {
      saved.current = snapshot(await window.api.settings.get())
      if (pending.current === 0) setSettings(saved.current)
    } catch (err) {
      toast.error(`Não foi possível carregar as configurações. ${errorMessage(err)}`)
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => { void refetch() }, [refetch])
  useEffect(() => window.api.onChanged((scope) => { if (scope === 'settings' || scope === 'all') void refetch() }), [refetch])

  const update = useCallback((patch: SettingsPatch) => {
    setSettings((current) => merge(current, patch))
    pending.current++
    const run = queue.current.then(() => window.api.settings.update(patch))
    queue.current = run.catch(() => undefined)
    return run
      .then((fresh) => { saved.current = snapshot(fresh); return true })
      .catch((err: unknown) => { toast.error(err); return false })
      .finally(() => {
        pending.current--
        if (pending.current === 0) setSettings(saved.current)
      })
  }, [toast])

  const replace = useCallback((next: Settings) => {
    saved.current = snapshot(next)
    if (pending.current === 0) setSettings(saved.current)
  }, [])

  const value = useMemo<SettingsApi>(() => ({ settings, loading, update, replace, refetch }), [settings, loading, update, replace, refetch])
  return <SettingsContext value={value}>{children}</SettingsContext>
}

/** settings, loading, update(patch) (optimistic), replace(settings), refetch() */
export function useSettings(): SettingsApi {
  const api = useContext(SettingsContext)
  if (!api) throw new Error('useSettings must be used inside <SettingsProvider>')
  return api
}
