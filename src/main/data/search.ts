import type { SearchResult } from '@shared/contract'
import { PROGRESS_LABEL, type SiteProgress, type ContactStatus } from '@shared/contract'
import { currentMonth, formatDateBR } from '@shared/dates'
import { formatBRL } from '@shared/money'
import type { Core } from '../core/core'
import { likeContains } from '../core/text'
import { all } from '../db/sql'
import { ENTRY_TEXT_MATCH } from '../finance/entries'
import { effectiveAmount } from '../finance/fixedRules'

const PER_TYPE = 8

/**
 * Sites (name, client, WhatsApp, address), lucros and despesas (description, notes, category, site)
 * and despesas fixas (name, notes, category). Accent and case insensitive; % and _ are literal.
 */
export function search(core: Core, query: string): SearchResult[] {
  const q = query.trim()
  if (!q) return []
  const { db } = core
  const text = likeContains(q)
  const digits = q.replace(/\D/g, '')
  const phone = digits.length >= 4 ? `%${digits}%` : ''
  const results: SearchResult[] = []

  for (const s of all<{ id: number; name: string; client_name: string; progress: SiteProgress; contact_status: ContactStatus | null }>(
    db,
    `SELECT id, name, client_name, progress, contact_status FROM sites
     WHERE fold(name) LIKE $text ESCAPE '\\' OR fold(client_name) LIKE $text ESCAPE '\\' OR fold(source) LIKE $text ESCAPE '\\'
       OR ($phone <> '' AND whatsapp LIKE $phone)
     ORDER BY created_at DESC, id DESC LIMIT ${PER_TYPE}`,
    { text, phone },
  )) {
    const detail = [s.client_name, s.contact_status ?? PROGRESS_LABEL[s.progress]].filter(Boolean).join(' · ')
    results.push({ type: 'site', id: s.id, title: s.name, subtitle: detail, route: `#/sites?site=${s.id}` })
  }

  for (const kind of ['lucro', 'despesa'] as const) {
    for (const e of all<{ id: number; description: string; amount_cents: number; date: string }>(
      db,
      `SELECT e.id, e.description, e.amount_cents, e.date FROM entries e
       LEFT JOIN categories c ON c.id = e.category_id LEFT JOIN sites s ON s.id = e.site_id
       WHERE e.kind = $kind AND ${ENTRY_TEXT_MATCH}
       ORDER BY e.date DESC, e.id DESC LIMIT ${PER_TYPE}`,
      { kind, text },
    )) {
      results.push({
        type: kind,
        id: e.id,
        title: e.description,
        subtitle: `${formatBRL(e.amount_cents)} · ${formatDateBR(e.date)}`,
        route: `#/financas?tab=${kind === 'lucro' ? 'lucros' : 'despesas'}&id=${e.id}`,
      })
    }
  }

  const month = currentMonth(core.now())
  for (const f of all<{ id: number; name: string; due_day: number }>(
    db,
    `SELECT f.id, f.name, f.due_day FROM fixed_expenses f LEFT JOIN categories c ON c.id = f.category_id
     WHERE fold(f.name) LIKE $text ESCAPE '\\' OR fold(f.notes) LIKE $text ESCAPE '\\' OR fold(c.name) LIKE $text ESCAPE '\\'
     ORDER BY f.name LIMIT ${PER_TYPE}`,
    { text },
  )) {
    const amounts = all<{ fromMonth: string; amountCents: number }>(db, 'SELECT from_month AS fromMonth, amount_cents AS amountCents FROM fixed_amounts WHERE fixed_id = $id ORDER BY from_month', { id: f.id })
    const amount = amounts.length ? `${formatBRL(effectiveAmount(amounts, month))} · ` : ''
    results.push({ type: 'fixa', id: f.id, title: f.name, subtitle: `${amount}vence dia ${f.due_day}`, route: `#/financas?tab=fixas&id=${f.id}` })
  }

  return results
}
