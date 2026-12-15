import type { ActivityItem, ContactStatus, FixedAmount } from '@shared/contract'
import { formatMonthBR } from '@shared/dates'
import type { Core } from '../core/core'
import { all } from '../db/sql'
import { effectiveAmount } from '../finance/fixedRules'

const withCategory = (label: string, category: string | null) => (category ? `${label} · ${category}` : label)

/** The latest things that happened, newest first: entries, paid fixed expenses, sites created or finished, status changes. */
export function recentActivity(core: Core, limit: number): ActivityItem[] {
  const { db } = core
  const p = { limit }
  const items: ActivityItem[] = []

  // A parcelamento is one purchase: it shows once (its first installment), with the total and the count.
  for (const r of all<{ id: number; kind: 'lucro' | 'despesa'; description: string; amount_cents: number; created_at: string; category: string | null; installment_count: number | null }>(
    db,
    `SELECT e.id, e.kind, e.description, e.created_at, c.name AS category, e.installment_count,
       CASE WHEN e.installment_group IS NULL THEN e.amount_cents
            ELSE (SELECT SUM(x.amount_cents) FROM entries x WHERE x.installment_group = e.installment_group) END AS amount_cents
     FROM entries e LEFT JOIN categories c ON c.id = e.category_id
     WHERE e.installment_number IS NULL OR e.installment_number = 1
     ORDER BY e.created_at DESC, e.id DESC LIMIT $limit`,
    p,
  )) {
    items.push({
      id: `${r.kind}:${r.id}`,
      type: r.kind,
      title: r.installment_count ? `${r.description} (${r.installment_count}x)` : r.description,
      detail: withCategory(r.kind === 'lucro' ? 'Lucro' : 'Despesa', r.category),
      amountCents: r.amount_cents,
      at: r.created_at,
    })
  }

  for (const r of all<{ fixed_id: number; month: string; paid_at: string; name: string }>(
    db,
    `SELECT p.fixed_id, p.month, p.paid_at, f.name FROM fixed_payments p JOIN fixed_expenses f ON f.id = p.fixed_id
     ORDER BY p.paid_at DESC LIMIT $limit`,
    p,
  )) {
    const amounts = all<FixedAmount>(db, 'SELECT from_month AS fromMonth, amount_cents AS amountCents FROM fixed_amounts WHERE fixed_id = $id ORDER BY from_month', { id: r.fixed_id })
    items.push({
      id: `fixa_paga:${r.fixed_id}:${r.month}`,
      type: 'fixa_paga',
      title: r.name,
      detail: `Despesa fixa paga · ${formatMonthBR(r.month)}`,
      amountCents: amounts.length ? effectiveAmount(amounts, r.month) : null,
      at: r.paid_at,
    })
  }

  for (const r of all<{ id: number; name: string; client_name: string; created_at: string }>(
    db, 'SELECT id, name, client_name, created_at FROM sites ORDER BY created_at DESC, id DESC LIMIT $limit', p,
  )) {
    items.push({ id: `site_criado:${r.id}`, type: 'site_criado', title: r.name, detail: r.client_name ? `Site criado · ${r.client_name}` : 'Site criado', amountCents: null, at: r.created_at })
  }

  for (const r of all<{ id: number; name: string; completed_at: string }>(
    db, 'SELECT id, name, completed_at FROM sites WHERE completed_at IS NOT NULL ORDER BY completed_at DESC LIMIT $limit', p,
  )) {
    items.push({ id: `site_concluido:${r.id}`, type: 'site_concluido', title: r.name, detail: 'Site concluído', amountCents: null, at: r.completed_at })
  }

  for (const r of all<{ id: number; status: ContactStatus | null; at: string; name: string }>(
    db,
    `SELECT e.id, e.status, e.at, s.name FROM status_events e JOIN sites s ON s.id = e.site_id ORDER BY e.at DESC, e.id DESC LIMIT $limit`,
    p,
  )) {
    items.push({ id: `status:${r.id}`, type: 'status', title: r.name, detail: r.status ?? 'status removido', amountCents: null, at: r.at })
  }

  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit)
}
