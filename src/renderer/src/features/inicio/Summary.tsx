import { CalendarClock, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { formatBRL } from '@shared/money'
import { GlassCard, Stat } from '@/ui'
import { Delta } from './Delta'
import { compareLabel, periodLabel, type Overview } from './overview'

/** Where the profit went: despesas, despesas fixas and what is left. Widths are shares of the larger of profit and spending. */
function Split({ overview }: { overview: Overview }) {
  const { lucrosCents, despesasCents, fixasCents } = overview.current
  const gastos = despesasCents + fixasCents
  const base = Math.max(lucrosCents, gastos)
  const left = Math.max(0, lucrosCents - gastos)
  const share = (cents: number) => (base > 0 ? `${(cents / base) * 100}%` : '0%')
  const parts = [
    { key: 'despesas', label: 'Despesas avulsas', cents: despesasCents, tone: 'coral' },
    { key: 'fixas', label: 'Despesas fixas', cents: fixasCents, tone: 'ochre' },
    { key: 'sobra', label: 'Sobra do lucro', cents: left, tone: 'teal' },
  ] as const

  if (base === 0) return <p className="ini-split-empty">Nenhum lançamento {periodLabel(overview.months)}.</p>
  return (
    <div className="ini-split">
      <div className="ini-split-bar" aria-hidden="true">
        {parts.map((p) => p.cents > 0 ? <i key={p.key} data-tone={p.tone} style={{ inlineSize: share(p.cents) }} /> : null)}
      </div>
      <dl className="ini-split-legend">
        {parts.map((p) => (
          <div key={p.key} className="ini-split-item">
            <dt><i data-tone={p.tone} aria-hidden="true" />{p.label}</dt>
            <dd className="gd-num">{formatBRL(p.cents)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function BalanceCard({ overview }: { overview: Overview }) {
  const { current, changes, months } = overview
  return (
    <GlassCard variant="raised" padding="lg" className="ini-balance">
      <Stat
        size="lg"
        icon={<Wallet aria-hidden="true" />}
        label={`Saldo ${periodLabel(months)}`}
        value={formatBRL(current.saldoCents)}
        tone={current.saldoCents < 0 ? 'negative' : 'default'}
        badge={<Delta value={changes?.saldo} />}
        hint={compareLabel(months)}
      />
      <Split overview={overview} />
    </GlassCard>
  )
}

export function KpiCards({ overview }: { overview: Overview }) {
  const { current, changes, months } = overview
  const hint = compareLabel(months)
  return (
    <div className="ini-kpis">
      <GlassCard variant="accent" className="ini-kpi-lucros">
        <Stat
          icon={<TrendingUp aria-hidden="true" />}
          label="Lucros"
          value={formatBRL(current.lucrosCents)}
          badge={<Delta value={changes?.lucros} />}
          hint={hint}
        />
      </GlassCard>
      <GlassCard>
        <Stat
          size="sm"
          icon={<TrendingDown aria-hidden="true" />}
          label="Despesas"
          value={formatBRL(current.despesasCents + current.fixasCents)}
          badge={<Delta value={changes?.gastos} invert />}
          hint={current.fixasCents > 0 ? `${formatBRL(current.despesasCents)} avulsas + ${formatBRL(current.fixasCents)} fixas` : hint}
        />
      </GlassCard>
      <GlassCard>
        <Stat
          size="sm"
          icon={<CalendarClock aria-hidden="true" />}
          label="Despesas fixas"
          value={formatBRL(current.fixasCents)}
          badge={<Delta value={changes?.fixas} invert />}
          hint={hint}
        />
        <dl className="ini-fixed-split">
          <div><dt><i data-tone="teal" aria-hidden="true" />Pagas</dt><dd className="gd-num">{formatBRL(current.fixasPagasCents)}</dd></div>
          <div><dt><i data-tone="ochre" aria-hidden="true" />Pendentes</dt><dd className="gd-num">{formatBRL(current.fixasPendentesCents)}</dd></div>
        </dl>
      </GlassCard>
    </div>
  )
}
