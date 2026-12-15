import { useEffect, useState } from 'react'
import type { ActivityItem, Site } from '@shared/contract'
import { useData, type DataState } from '@/lib'
import { DEFAULT_PERIOD, PERIODS, SCOPES, type PeriodValue } from './overview'

/** What several cards share: every site and the latest activity. */
export interface Base {
  sites: Site[]
  activity: ActivityItem[]
  /** Whether any fixed expense exists (it counts as an entry for the first-run check). */
  hasFixed: boolean
  /** Whether any saving exists (a saving made without an entry leaves no activity). */
  hasSavings: boolean
}

export function useBase(): DataState<Base> {
  return useData(async () => {
    const [sites, activity, fixed, savings] = await Promise.all([
      window.api.sites.list(),
      window.api.data.recentActivity(8),
      window.api.finance.listFixed(),
      window.api.savings.list(),
    ])
    return { sites, activity, hasFixed: fixed.length > 0, hasSavings: savings.length > 0 }
  }, [], SCOPES)
}

/** True when there is nothing at all yet: no entries, no fixed expenses, no savings and no sites. */
export function isFirstRun(base: Base): boolean {
  return base.sites.length === 0 && base.activity.length === 0 && !base.hasFixed && !base.hasSavings
}

const STORAGE_KEY = 'inicio.periodo'

function readPeriod(): PeriodValue {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    const match = PERIODS.find((p) => p.value === stored)
    if (match) return match.value
  } catch { /* storage unavailable: use the default */ }
  return DEFAULT_PERIOD
}

/** The chosen period, remembered between visits when the browser storage works. */
export function usePeriod(): [PeriodValue, (value: PeriodValue) => void] {
  const [period, setPeriod] = useState<PeriodValue>(readPeriod)
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, period) } catch { /* not remembered */ }
  }, [period])
  return [period, setPeriod]
}
