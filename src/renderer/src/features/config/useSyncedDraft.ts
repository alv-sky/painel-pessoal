import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'

/** Unsaved drafts of cards that were unmounted (the user left Configurações), by key, with the saved value they edit. */
const kept = new Map<string, { saved: unknown; draft: unknown }>()

/**
 * Form state that starts from the saved value. When the saved value changes later (another window, a restore, a save
 * from here) the form follows it, unless the user has unsaved edits, which are kept.
 * With `keepAs`, unsaved edits also survive leaving the page: they come back when the card mounts again, as long as
 * the saved value is still the one they were made on.
 */
export function useSyncedDraft<T>(saved: T, same: (a: T, b: T) => boolean = Object.is, keepAs?: string): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [draft, setDraft] = useState<T>(() => {
    const stash = keepAs ? kept.get(keepAs) : undefined
    return stash && same(stash.saved as T, saved) ? (stash.draft as T) : saved
  })
  const previous = useRef(saved)

  useEffect(() => {
    if (same(previous.current, saved)) return
    const before = previous.current
    previous.current = saved
    setDraft((current) => (same(current, before) ? saved : current))
  }, [saved, same])

  const dirty = !same(draft, saved)
  const latest = useRef({ draft, saved, dirty })
  latest.current = { draft, saved, dirty }
  useEffect(() => {
    if (!keepAs) return
    kept.delete(keepAs)
    return () => {
      if (latest.current.dirty) kept.set(keepAs, { saved: latest.current.saved, draft: latest.current.draft })
      else kept.delete(keepAs)
    }
  }, [keepAs])

  return [draft, setDraft, dirty]
}
