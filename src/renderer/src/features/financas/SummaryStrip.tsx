import { CircleAlert } from 'lucide-react'
import type { MonthSummary, YearMonth } from '@shared/contract'
import { addMonths } from '@shared/dates'
import { formatBRL } from '@shared/money'
import { Button, ChangeBadge, GlassCard, Skeleton, Stat, percentChange } from '@/ui'
import { useData } from '@/lib'

const empty = (month: YearMonth): MonthSummary => ({ month, lucrosCents: 0, despesasCents: 0, fixasCents: 0, fixasPagasCents: 0, fixasPendentesCents: 0, saldoCents: 0 })

/** Lucros, Despesas, Despesas fixas and Saldo of the chosen month, with the change against the month before. */
export function SummaryStrip({ month }: { month: YearMonth }) {
  const previous = addMonths(month, -1)
  const { data, loading, error, reload } = useData(() => window.api.finance.summary(previous, month), [month], ['finance'])
  const current = data ? (data.find((item) => item.month === month) ?? empty(month)) : undefined
  const before = data?.find((item) => item.month === previous)

  if (!current && error) {
    return (
      <GlassCard>
        <div className="gd-row gd-row-between" role="alert">
          <span className="gd-row" style={{ flexWrap: 'nowrap' }}><CircleAlert aria-hidden="true" className="gd-neg" style={{ inlineSize: 18, blockSize: 18 }} />Não foi possível carregar o resumo do mês. {error}</span>
          <Button size="sm" onClick={reload}>Tentar de novo</Button>
        </div>
      </GlassCard>
    )
  }

  if (!current) {
    return (
      <div className="fin-strip" aria-busy={loading} aria-label="Resumo do mês">
        {Array.from({ length: 4 }, (_, i) => (
          <GlassCard key={i}>
            <div className="gd-stack" style={{ gap: 10 }}><Skeleton width="45%" height={12} /><Skeleton width="75%" height={26} /><Skeleton width="55%" height={11} /></div>
          </GlassCard>
        ))}
      </div>
    )
  }

  /** The change badge with "vs. mês anterior"; `extra` goes on a second line so it is not read as part of the change. */
  const change = (now: number, prev: number | undefined, invert = false, extra?: string) => {
    const percent = prev === undefined ? null : percentChange(now, prev)
    if (percent === null) return extra ? { hint: extra } : {}
    return { badge: <ChangeBadge value={percent} invert={invert} />, hint: extra ? <>vs. mês anterior<br />{extra}</> : 'vs. mês anterior' }
  }

  return (
    <section className="fin-strip" aria-label="Resumo do mês">
      {/* Same treatment as Início: the teal accent card is Lucros, and a negative Saldo is red, never on a teal card. */}
      <GlassCard variant="accent">
        <Stat label="Lucros" value={formatBRL(current.lucrosCents)} {...change(current.lucrosCents, before?.lucrosCents)} />
      </GlassCard>
      <GlassCard>
        {/* All the money that went out: the avulsas plus the fixed ones (the next card details the fixed ones). */}
        <Stat
          label="Despesas"
          value={formatBRL(current.despesasCents + current.fixasCents)}
          {...change(current.despesasCents + current.fixasCents, before ? before.despesasCents + before.fixasCents : undefined, true,
            current.fixasCents > 0 ? `${formatBRL(current.despesasCents)} avulsas + ${formatBRL(current.fixasCents)} fixas` : undefined)}
        />
      </GlassCard>
      <GlassCard>
        <Stat
          label="Despesas fixas"
          value={formatBRL(current.fixasCents)}
          {...change(current.fixasCents, before?.fixasCents, true,
            current.fixasPendentesCents > 0 ? `${formatBRL(current.fixasPendentesCents)} pendentes` : current.fixasCents > 0 ? 'todas pagas' : 'nenhuma no mês')}
        />
      </GlassCard>
      <GlassCard variant="raised">
        <Stat
          label="Saldo"
          value={formatBRL(current.saldoCents)}
          tone={current.saldoCents < 0 ? 'negative' : 'default'}
          {...change(current.saldoCents, before?.saldoCents, false, 'lucros − despesas')}
        />
      </GlassCard>
    </section>
  )
}
