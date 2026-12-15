import { useEffect, useState } from 'react'
import type { ISODate } from '@shared/contract'
import { todayISO } from '@shared/dates'

/**
 * Today's local date (YYYY-MM-DD), kept current while the app stays open: it changes just after local midnight and is
 * checked again whenever the window gets focus or becomes visible (timers do not run while the computer sleeps).
 * Use it as a dependency so "today" and "this month" follow the computer clock.
 */
export function useToday(): ISODate {
  const [today, setToday] = useState(() => todayISO())
  useEffect(() => {
    let timer: number | undefined
    const check = () => {
      setToday(todayISO())
      window.clearTimeout(timer)
      const now = new Date()
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1)
      timer = window.setTimeout(check, nextMidnight.getTime() - now.getTime())
    }
    const onVisible = () => { if (document.visibilityState === 'visible') check() }
    check()
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])
  return today
}
