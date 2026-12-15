import { useMemo, useState, type ReactNode } from 'react'
import { CalendarCheck, Download, Plus, SearchX } from 'lucide-react'
import type { FixedFilter, FixedOccurrence, YearMonth } from '@shared/contract'
import { formatDateBR, formatDateTimeBR, todayISO } from '@shared/dates'
import { formatBRL } from '@shared/money'
import { Button, EmptyState, GlassCard, Skeleton, Stat, StatusPill, Table, TableBody, TableHead, Td, Th, Toggle, Tr } from '@/ui'
import { useData, useToast } from '@/lib'
import { monthTitle, useScrollToRow } from './common'

export const occurrenceRowId = (fixedId: number) => `fin-fixa-venc-${fixedId}`

interface FixedOccurrencesCardProps {
  month: YearMonth
  highlightId: number | null
  hasDefinitions: boolean
  /** Text and category filter of the tab; `filtered` says whether it narrows anything. */
  filter: FixedFilter
  filtered: boolean
  onClearFilters: () => void
  /** The search box and category select, shown above the list. */
  toolbar: ReactNode
  onNew: () => void
}

/** What is due in the chosen month, with the paid switch and the Pagas / Pendentes / Total subtotals. */
export function FixedOccurrencesCard({ month, highlightId, hasDefinitions, filter, filtered, onClearFilters, toolbar, onNew }: FixedOccurrencesCardProps) {
  const toast = useToast()
  const occurrences = useData(() => window.api.finance.fixedOccurrences(month, filter), [month, filter], ['finance', 'categories'])
  const [busy, setBusy] = useState<ReadonlySet<number>>(new Set())
  const [exporting, setExporting] = useState(false)
  const list = occurrences.data
  const today = todayISO()

  useScrollToRow(highlightId === null ? null : occurrenceRowId(highlightId), list)

  const totals = useMemo(() => {
    let paid = 0
    let pending = 0
    for (const item of list ?? []) {
      if (item.paid) paid += item.amountCents
      else pending += item.amountCents
    }
    return { paid, pending, total: paid + pending }
  }, [list])

  const setPaid = async (item: FixedOccurrence, paid: boolean) => {
    if (busy.has(item.fixedId)) return
    setBusy((set) => new Set(set).add(item.fixedId))
    try {
      await window.api.finance.setFixedPaid(item.fixedId, month, paid)
      occurrences.reload()
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy((set) => { const next = new Set(set); next.delete(item.fixedId); return next })
    }
  }

  const exportCsv = async () => {
    setExporting(true)
    try {
      // The CSV has what the list shows: the month, narrowed by the search and category when they are set.
      const path = await window.api.finance.exportCsv({ type: 'fixas', month, ...(filtered ? { filter } : {}) })
      if (path) toast.success(`CSV salvo em ${path}`)
    } catch (err) {
      toast.error(err)
    } finally {
      setExporting(false)
    }
  }

  let body
  if (list === undefined && occurrences.error === null) {
    body = <div className="gd-stack" aria-busy="true" aria-label="Carregando vencimentos">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} height={38} radius={10} />)}</div>
  } else if (list === undefined) {
    body = <EmptyState icon={<SearchX />} title="Não foi possível carregar" text={occurrences.error} action={<Button onClick={occurrences.reload}>Tentar de novo</Button>} />
  } else if (list.length === 0 && filtered) {
    body = (
      <EmptyState
        icon={<SearchX />}
        title="Nenhum resultado"
        text={`Nenhuma despesa fixa de ${monthTitle(month).toLowerCase()} combina com a busca e a categoria escolhidas.`}
        action={<Button onClick={onClearFilters}>Limpar filtros</Button>}
      />
    )
  } else if (list.length === 0) {
    body = hasDefinitions ? (
      <EmptyState icon={<CalendarCheck />} title={`Nada vence em ${monthTitle(month).toLowerCase()}`} text="Nenhuma despesa fixa está ativa neste mês. Troque de mês ou cadastre uma nova." action={<Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={onNew}>Nova despesa fixa</Button>} />
    ) : (
      <EmptyState
        icon={<CalendarCheck />}
        title="Nenhuma despesa fixa cadastrada"
        text="Despesas fixas são as contas que se repetem todo mês, como aluguel, internet e assinaturas. Cadastre uma vez e ela aparece em todos os meses, para você marcar como paga."
        action={<Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={onNew} data-testid="primeira-fixa">Nova despesa fixa</Button>}
      />
    )
  } else {
    body = (
      <>
        <div className="fin-subtotals">
          <Stat size="sm" label="Pagas" tone="positive" value={formatBRL(totals.paid)} />
          <Stat size="sm" label="Pendentes" value={formatBRL(totals.pending)} />
          <Stat size="sm" label={filtered ? 'Total na busca' : 'Total do mês'} value={formatBRL(totals.total)} />
        </div>
        <Table caption={`Despesas fixas de ${monthTitle(month).toLowerCase()}`} style={{ tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ inlineSize: 64 }} />
            <col />
            <col style={{ inlineSize: 112 }} />
            <col style={{ inlineSize: '22%' }} />
            <col style={{ inlineSize: 132 }} />
            <col style={{ inlineSize: 118 }} />
          </colgroup>
          <TableHead>
            <tr>
              <Th>Paga</Th>
              <Th>Despesa</Th>
              <Th>Vencimento</Th>
              <Th>Categoria</Th>
              <Th align="end">Valor</Th>
              <Th align="end">Situação</Th>
            </tr>
          </TableHead>
          <TableBody>
            {list.map((item) => {
              const overdue = !item.paid && item.dueDate < today
              return (
                <Tr key={item.fixedId} id={occurrenceRowId(item.fixedId)} highlighted={item.fixedId === highlightId}>
                  <Td>
                    <Toggle
                      checked={item.paid}
                      disabled={busy.has(item.fixedId)}
                      label={<span className="gd-sr">{`${item.name}: paga`}</span>}
                      onChange={(paid) => void setPaid(item, paid)}
                      data-testid={`paga-${item.fixedId}`}
                    />
                  </Td>
                  <Td><div className="gd-ellipsis" title={item.name}>{item.name}</div></Td>
                  <Td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{formatDateBR(item.dueDate)}</Td>
                  <Td>{item.categoryName ? <div className="gd-ellipsis" title={item.categoryName}>{item.categoryName}</div> : <span className="gd-muted">Sem categoria</span>}</Td>
                  <Td numeric>{formatBRL(item.amountCents)}</Td>
                  <Td align="end">
                    <span title={item.paid && item.paidAt ? `Paga em ${formatDateTimeBR(item.paidAt)}` : undefined}>
                      <StatusPill tone={item.paid ? 'paid' : overdue ? 'overdue' : 'pending'}>{item.paid ? 'paga' : overdue ? 'atrasada' : 'pendente'}</StatusPill>
                    </span>
                  </Td>
                </Tr>
              )
            })}
          </TableBody>
        </Table>
      </>
    )
  }

  return (
    <GlassCard
      title={`Vencimentos de ${monthTitle(month).toLowerCase()}`}
      subtitle="Cada despesa fixa ativa no mês conta no saldo, paga ou não."
      action={
        <div className="gd-row">
          <Button icon={<Download aria-hidden="true" />} loading={exporting} disabled={list === undefined || list.length === 0} onClick={() => void exportCsv()} data-testid="exportar-csv">Exportar CSV</Button>
          <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={onNew} data-testid="novo-fixa">Nova despesa fixa</Button>
        </div>
      }
    >
      {hasDefinitions || filtered ? toolbar : null}
      {body}
    </GlassCard>
  )
}
