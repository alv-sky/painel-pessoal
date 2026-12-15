import { useCallback, useMemo, useRef, useState } from 'react'
import type { ContactStatus, Site } from '@shared/contract'
import { useToast } from '@/lib'
import { PROGRESS_OTHER } from './helpers'

export interface SiteActions {
  /** Ids with a change in flight: their controls are disabled so nothing is sent twice. */
  busy: ReadonlySet<number>
  /** Ids whose preview capture is running right now (the list also reports 'capturing' from main). */
  capturing: ReadonlySet<number>
  toggleProgress(site: Site): Promise<boolean>
  /** Resolves true when saved. null clears the status. */
  setStatus(site: Site, status: ContactStatus | null): Promise<boolean>
  capture(site: Site): Promise<void>
  upload(site: Site): Promise<void>
  openSite(site: Site): Promise<void>
}

function withId(set: ReadonlySet<number>, id: number, present: boolean): ReadonlySet<number> {
  const next = new Set(set)
  if (present) next.add(id)
  else next.delete(id)
  return next
}

/**
 * Every single-site change of the page, with its toast on failure. The list itself refreshes through the 'sites'
 * change event, so nothing here patches local data. `onAccepted` runs after "proposta aceita" was saved.
 */
export function useSiteActions(onAccepted: (site: Site) => void): SiteActions {
  const toast = useToast()
  const toastRef = useRef(toast)
  toastRef.current = toast
  const acceptedRef = useRef(onAccepted)
  acceptedRef.current = onAccepted
  const [busy, setBusy] = useState<ReadonlySet<number>>(new Set())
  const [capturing, setCapturing] = useState<ReadonlySet<number>>(new Set())

  const track = useCallback(async <T,>(id: number, work: () => Promise<T>): Promise<{ value: T } | null> => {
    setBusy((s) => withId(s, id, true))
    try {
      return { value: await work() }
    } catch (err) {
      toastRef.current.error(err)
      return null
    } finally {
      setBusy((s) => withId(s, id, false))
    }
  }, [])

  return useMemo<SiteActions>(() => ({
    busy,
    capturing,
    async toggleProgress(site) {
      return (await track(site.id, () => window.api.sites.setProgress(site.id, PROGRESS_OTHER[site.progress]))) !== null
    },
    async setStatus(site, status) {
      const done = await track(site.id, () => window.api.sites.setContactStatus(site.id, status))
      if (!done) return false
      toastRef.current.success(status ? `Status: ${status}.` : 'Status removido.')
      if (status === 'proposta aceita') acceptedRef.current(done.value)
      return true
    },
    async capture(site) {
      setCapturing((s) => withId(s, site.id, true))
      try {
        await window.api.sites.capturePreview(site.id)
      } catch (err) {
        toastRef.current.error(err)
      } finally {
        setCapturing((s) => withId(s, site.id, false))
      }
    },
    async upload(site) {
      await track(site.id, () => window.api.sites.uploadPreview(site.id))
    },
    async openSite(site) {
      try {
        await window.api.sites.open(site.id)
      } catch (err) {
        toastRef.current.error(err)
      }
    },
  }), [busy, capturing, track])
}
