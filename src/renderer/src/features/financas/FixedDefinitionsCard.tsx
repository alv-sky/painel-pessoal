import { CalendarOff, Coins, Pencil, SearchX, Trash2 } from 'lucide-react'
import type { FixedExpense } from '@shared/contract'
import { currentMonth, formatMonthShortBR } from '@shared/dates'
import { formatBRL } from '@shared/money'
import { Button, EmptyState, GlassCard, Menu, Skeleton, StatusPill, Table, TableBody, TableHead, Td, Th, Tr, type MenuItem } from '@/ui'
import type { DataState } from '@/lib'
import { useScrollToRow } from './common'

export const definitionRowId = (id: number) => `fin-fixa-def-${id}`

export interface FixedActions {
  onEdit: (fixed: FixedExpense) => void
  onChangeAmount: (fixed: FixedExpense) => void
  onEnd: (fixed: FixedExpense) => void
  onDelete: (fixed: FixedExpense) => void
}

interface FixedDefinitionsCardProps extends FixedActions {
  definitions: DataState<FixedExpense[]>
  /** The tab's search or category filter is narrowing the list. */
  filtered: boolean
  highlightId: number | null
}

function periodText(fixed: FixedExpense): string {
  const start = formatMonthShortBR(fixed.startMonth)
  return fixed.endMonth ? `${start} a ${formatMonthShortBR(fixed.endMonth)}` : `desde ${start}`
}

/** Manage the fixed expenses themselves: edit, change the amount from a month on, end, delete. */
export function FixedDefinitionsCard({ definitions, filtered, highlightId, onEdit, onChangeAmount, onEnd, onDelete }: FixedDefinitionsCardProps) {
  const list = definitions.data
  const now = currentMonth()
  useScrollToRow(highlightId === null ? null : definitionRowId(highlightId), list)

  let body
  if (list === undefined && definitions.error === null) {
    body = <div className="gd-stack" aria-busy="true" aria-label="Carregando cadastro">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} height={38} radius={10} />)}</div>
  } else if (list === undefined) {
    body = <EmptyState icon={<SearchX />} title="Não foi possível carregar o cadastro" text={definitions.error} action={<Button onClick={definitions.reload}>Tentar de novo</Button>} />
  } else if (list.length === 0) {
    return null
  } else {
    body = (
      <Table caption="Cadastro de despesas fixas" style={{ tableLayout: 'fixed' }}>
        <colgroup>
          <col />
          <col style={{ inlineSize: 92 }} />
          <col style={{ inlineSize: 128 }} />
          <col style={{ inlineSize: '19%' }} />
          <col style={{ inlineSize: 176 }} />
          <col style={{ inlineSize: 52 }} />
        </colgroup>
        <TableHead>
          <tr>
            <Th>Despesa</Th>
            <Th>Vence dia</Th>
            <Th align="end">Valor atual</Th>
            <Th>Categoria</Th>
            <Th>Período</Th>
            <Th align="end"><span className="gd-sr">Ações</span></Th>
          </tr>
        </TableHead>
        <TableBody>
          {list.map((fixed) => {
            const ended = fixed.endMonth !== null && fixed.endMonth < now
            const items: Array<MenuItem | 'separator'> = [
              { label: 'Editar', icon: <Pencil aria-hidden="true" />, onSelect: () => onEdit(fixed) },
              { label: 'Alterar valor', icon: <Coins aria-hidden="true" />, onSelect: () => onChangeAmount(fixed) },
              { label: ended ? 'Mudar encerramento' : 'Encerrar', icon: <CalendarOff aria-hidden="true" />, onSelect: () => onEnd(fixed) },
              'separator',
              { label: 'Excluir', icon: <Trash2 aria-hidden="true" />, danger: true, onSelect: () => onDelete(fixed) },
            ]
            return (
              <Tr key={fixed.id} id={definitionRowId(fixed.id)} highlighted={fixed.id === highlightId} quiet={ended}>
                <Td>
                  <div className="gd-ellipsis" title={fixed.name}>{fixed.name}</div>
                  {fixed.notes ? <div className="gd-ellipsis gd-muted" style={{ fontSize: 11, fontWeight: 560, marginBlockStart: 2 }} title={fixed.notes}>{fixed.notes}</div> : null}
                </Td>
                <Td style={{ fontWeight: 600 }}>{fixed.dueDay}</Td>
                <Td numeric>{formatBRL(fixed.currentAmountCents)}</Td>
                <Td>{fixed.categoryName ? <div className="gd-ellipsis" title={fixed.categoryName}>{fixed.categoryName}</div> : <span className="gd-muted">Sem categoria</span>}</Td>
                <Td>
                  <span className="gd-row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                    <span style={{ whiteSpace: 'nowrap' }}>{periodText(fixed)}</span>
                    {ended ? <StatusPill tone="neutral" dot={false}>encerrada</StatusPill> : null}
                  </span>
                </Td>
                <Td align="end">
                  <Menu label={`Ações de ${fixed.name}`} items={items} />
                </Td>
              </Tr>
            )
          })}
        </TableBody>
      </Table>
    )
  }

  return (
    <GlassCard
      title="Cadastro"
      subtitle={filtered
        ? 'Só as despesas fixas que combinam com a busca e a categoria acima, de qualquer mês.'
        : 'Todas as despesas fixas, de qualquer mês. Mudar o valor vale só dali em diante.'}
    >
      {body}
    </GlassCard>
  )
}
