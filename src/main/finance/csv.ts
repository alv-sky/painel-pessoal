// CSV for Brazilian Excel: UTF-8 with BOM, ";" separator, CRLF line ends, every cell quoted,
// amounts as "1234,56" and dates as DD/MM/AAAA.
import { PAYMENT_METHOD_LABEL, type CsvExportRequest, type Entry, type FixedOccurrence } from '@shared/contract'
import { formatDateBR, formatDateTimeBR, todayISO } from '@shared/dates'
import { formatCentsCsv } from '@shared/money'
import type { Core } from '../core/core'
import { listEntries } from './entries'
import { fixedOccurrences } from './fixed'

/** A cell that starts with = + - @ tab or CR would run as a formula in Excel: prefix it with an apostrophe. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replace(/\r\n?/g, '\n').replace(/"/g, '""')}"`
}

export function toCsv(rows: string[][]): string {
  return `﻿${rows.map((r) => r.map(csvCell).join(';')).join('\r\n')}\r\n`
}

/** Despesas get extra "Pagamento" (Pix / Cartão de crédito) and "Parcela" ("3 de 10": "3/10" would become a date in Excel) columns. */
export function entriesCsv(entries: Entry[], withPayment = false): string {
  const header = ['Data', 'Descrição', 'Categoria', 'Site', 'Valor (R$)', ...(withPayment ? ['Pagamento', 'Parcela'] : []), 'Observações']
  return toCsv([
    header,
    ...entries.map((e) => [
      formatDateBR(e.date),
      e.description,
      e.categoryName ?? '',
      e.siteName ?? '',
      formatCentsCsv(e.amountCents),
      ...(withPayment ? [e.paymentMethod ? PAYMENT_METHOD_LABEL[e.paymentMethod] : '', e.installment ? `${e.installment.number} de ${e.installment.count}` : ''] : []),
      e.notes,
    ]),
  ])
}

export function fixedCsv(occurrences: FixedOccurrence[]): string {
  const header = ['Nome', 'Vencimento', 'Categoria', 'Valor (R$)', 'Situação', 'Pago em']
  return toCsv([
    header,
    ...occurrences.map((o) => [
      o.name,
      formatDateBR(o.dueDate),
      o.categoryName ?? '',
      formatCentsCsv(o.amountCents),
      o.paid ? 'Paga' : 'Pendente',
      o.paidAt ? formatDateTimeBR(o.paidAt) : '',
    ]),
  ])
}

/** File name suggested in the save dialog, for example "lucros-2026-12.csv". */
export function defaultCsvName(req: CsvExportRequest, now: Date): string {
  if (req.type === 'fixas') return `despesas-fixas-${req.month}.csv`
  const { from, to } = req.filter
  if (from && to && from.slice(0, 7) === to.slice(0, 7) && from.endsWith('-01')) return `${req.type}-${from.slice(0, 7)}.csv`
  if (from && to) return `${req.type}-${from}-a-${to}.csv`
  return `${req.type}-${todayISO(now)}.csv`
}

export function buildCsv(core: Core, req: CsvExportRequest): string {
  if (req.type === 'fixas') return fixedCsv(fixedOccurrences(core, req.month, req.filter))
  const kind = req.type === 'lucros' ? 'lucro' : 'despesa'
  return entriesCsv(listEntries(core.db, { ...req.filter, kind }), kind === 'despesa')
}
