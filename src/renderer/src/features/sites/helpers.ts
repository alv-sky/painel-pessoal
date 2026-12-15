import { CONTACT_STATUSES, type ContactStatus, type Site, type SiteProgress } from '@shared/contract'
import { daysBetween, toISODate, todayISO } from '@shared/dates'

export type ProgressFilter = 'todos' | SiteProgress
/** 'sem' = sites with no contact status. */
export type StatusFilter = 'todos' | 'sem' | ContactStatus

export interface Filters {
  text: string
  progress: ProgressFilter
  status: StatusFilter
}

export const NO_FILTERS: Filters = { text: '', progress: 'todos', status: 'todos' }

/** Reads the ?status= route parameter: a contact status label, or "sem status". Anything else means no filter. */
export function statusFromParam(value: string | undefined): StatusFilter {
  if (value === undefined) return 'todos'
  if ((CONTACT_STATUSES as readonly string[]).includes(value)) return value as ContactStatus
  return value === 'sem' || value === 'sem status' ? 'sem' : 'todos'
}

export function statusParamOf(status: StatusFilter): string | null {
  return status === 'todos' ? null : status === 'sem' ? 'sem status' : status
}

/** Reads the ?andamento= route parameter ('em_desenvolvimento' or 'concluido'). Anything else means no filter. */
export function progressFromParam(value: string | undefined): ProgressFilter {
  return value === 'em_desenvolvimento' || value === 'concluido' ? value : 'todos'
}

/** Lowercase without accents, for forgiving searches. */
export function fold(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function matchesText(site: Site, query: string): boolean {
  const q = fold(query.trim())
  if (q === '') return true
  const haystack = fold([site.name, site.clientName, site.source, site.notes].join('\n'))
  if (haystack.includes(q)) return true
  const digits = q.replace(/\D/g, '')
  return digits.length >= 3 && site.whatsapp.replace(/\D/g, '').includes(digits)
}

/** `skip` leaves one filter out, to count how many sites each of its options would show. */
export function applyFilters(sites: readonly Site[], filters: Filters, skip?: 'progress' | 'status'): Site[] {
  return sites.filter((site) => {
    if (!matchesText(site, filters.text)) return false
    if (skip !== 'progress' && filters.progress !== 'todos' && site.progress !== filters.progress) return false
    if (skip !== 'status') {
      if (filters.status === 'sem' && site.contactStatus !== null) return false
      if (filters.status !== 'todos' && filters.status !== 'sem' && site.contactStatus !== filters.status) return false
    }
    return true
  })
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

/** Days without an answer when the message was sent more than `limit` calendar days ago (as in Retomar contato), otherwise null. */
export function daysWithoutAnswer(site: Site, limit: number): number | null {
  if (site.contactStatus !== 'mensagem enviada' || !site.contactStatusAt) return null
  const sent = new Date(site.contactStatusAt)
  if (Number.isNaN(sent.getTime())) return null
  const days = daysBetween(toISODate(sent), todayISO())
  return days > limit ? days : null
}

export type SourceResult = { ok: true; source: string } | { ok: false; error: string }

const SCHEME = /^[a-z][a-z\d+.-]*:\/\//i

/** Adds https:// to an address typed without a scheme and checks that the result is a usable http(s) address. */
export function normalizeUrl(raw: string): SourceResult {
  const text = raw.trim()
  if (text === '') return { ok: true, source: '' }
  const candidate = SCHEME.test(text) ? text : `https://${text}`
  try {
    const url = new URL(candidate)
    const hostOk = url.hostname === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(url.hostname) || url.hostname.includes('.')
    if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !hostOk || /\s/.test(text)) throw new Error('invalid')
    return { ok: true, source: candidate }
  } catch {
    return { ok: false, error: 'Endereço inválido. Exemplo: https://meusite.com.br' }
  }
}

export const PROGRESS_OTHER: Record<SiteProgress, SiteProgress> = { em_desenvolvimento: 'concluido', concluido: 'em_desenvolvimento' }
