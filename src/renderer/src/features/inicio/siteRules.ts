import { STATUS_MENSAGEM_ENVIADA, type Site } from '@shared/contract'
import { daysBetween, toISODate, todayISO } from '@shared/dates'

/** Finished sites with a WhatsApp number that were never contacted. */
export function readyToContact(sites: readonly Site[]): Site[] {
  return sites.filter((s) => s.progress === 'concluido' && s.contactStatus === null && s.whatsapp !== '')
}

export interface FollowUpItem { site: Site; daysAgo: number }

/** Sites whose message was sent more than `followUpDays` calendar days ago and got no answer yet, the oldest first. */
export function needingFollowUp(sites: readonly Site[], followUpDays: number, today = todayISO()): FollowUpItem[] {
  const items: FollowUpItem[] = []
  for (const site of sites) {
    if (site.contactStatus !== STATUS_MENSAGEM_ENVIADA || !site.contactStatusAt) continue
    const sentOn = new Date(site.contactStatusAt)
    if (Number.isNaN(sentOn.getTime())) continue
    const daysAgo = daysBetween(toISODate(sentOn), today)
    if (daysAgo > followUpDays) items.push({ site, daysAgo })
  }
  return items.sort((a, b) => b.daysAgo - a.daysAgo)
}

export function agoLabel(days: number): string {
  if (days <= 0) return 'hoje'
  return days === 1 ? 'há 1 dia' : `há ${days} dias`
}
