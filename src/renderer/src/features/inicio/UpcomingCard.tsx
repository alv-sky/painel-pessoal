import { useState } from 'react'
import { Check, PartyPopper } from 'lucide-react'
import type { FixedOccurrence } from '@shared/contract'
import { formatDateBR } from '@shared/dates'
import { formatBRL } from '@shared/money'
import { Button, GlassCard, StatusPill } from '@/ui'
import { useData, useToast, useToday } from '@/lib'
import { ListSkeleton, MiniEmpty, Section } from './Section'
import { SCOPES } from './overview'

const DAYS_AHEAD = 7

function UpcomingItem({ item, overdue, busy, onPay }: { item: FixedOccurrence; overdue: boolean; busy: boolean; onPay: () => void }) {
  return (
    <li className="ini-item" data-overdue={overdue || undefined}>
      <span className="ini-item-main">
        <strong className="gd-ellipsis">{item.name}</strong>
        <small>
          {overdue ? 'Venceu em' : 'Vence em'} {formatDateBR(item.dueDate)}
          {overdue ? <StatusPill tone="overdue">atrasada</StatusPill> : null}
        </small>
      </span>
      <span className="ini-item-side gd-num">{formatBRL(item.amountCents)}</span>
      <Button
        size="sm"
        icon={<Check />}
        loading={busy}
        aria-label={`Marcar ${item.name} como paga`}
        data-testid={`pagar-${item.fixedId}`}
        onClick={onPay}
      >
        Marcar como paga
      </Button>
    </li>
  )
}

/** Unpaid fixed expenses that are overdue or due in the next 7 days, with a button to mark each as paid. */
export function UpcomingCard() {
  const toast = useToast()
  const today = useToday() // main computes "due soon" with the clock at the time of the call: ask again on a new day
  const state = useData(() => window.api.finance.upcomingFixed(DAYS_AHEAD), [today], SCOPES)
  const [paying, setPaying] = useState<ReadonlySet<string>>(new Set())

  const pay = async (item: FixedOccurrence) => {
    const key = `${item.fixedId}:${item.month}`
    if (paying.has(key)) return
    setPaying((set) => new Set(set).add(key))
    try {
      await window.api.finance.setFixedPaid(item.fixedId, item.month, true)
      toast.success(`${item.name} marcada como paga.`)
      state.reload()
    } catch (error) {
      toast.error(error)
    } finally {
      setPaying((set) => { const next = new Set(set); next.delete(key); return next })
    }
  }

  return (
    <GlassCard title="Despesas fixas a vencer" subtitle="Atrasadas e as dos próximos 7 dias">
      <Section state={state} skeleton={<ListSkeleton />}>
        {(items) => items.length === 0 ? (
          <MiniEmpty icon={<PartyPopper />} title="Tudo em dia" text="Nenhuma despesa fixa atrasada ou vencendo nos próximos 7 dias." />
        ) : (
          <ul className="ini-list">
            {items.map((item) => (
              <UpcomingItem
                key={`${item.fixedId}:${item.month}`}
                item={item}
                overdue={item.dueDate < today}
                busy={paying.has(`${item.fixedId}:${item.month}`)}
                onPay={() => void pay(item)}
              />
            ))}
          </ul>
        )}
      </Section>
    </GlassCard>
  )
}
