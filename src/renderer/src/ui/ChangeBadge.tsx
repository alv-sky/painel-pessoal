import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'

const percentFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1, signDisplay: 'always' })

/** Percentage change from previous to current. null when there is no basis (previous is 0). */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null
  return ((current - previous) / Math.abs(previous)) * 100
}

export interface ChangeBadgeProps {
  /** Percent change (12.5 means +12,5%). null or undefined shows "sem dados". */
  value: number | null | undefined
  /** For numbers where going up is bad (despesas): up is shown in red and down in green. */
  invert?: boolean
}

/** Small badge with an arrow and the signed percentage. */
export function ChangeBadge({ value, invert = false }: ChangeBadgeProps) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return <span className="gd-delta" data-tone="none" aria-label="Variação indisponível"><Minus aria-hidden="true" />sem dados</span>
  }
  const rounded = Math.round(value * 10) / 10
  const text = `${percentFormat.format(rounded)}%`
  if (rounded === 0) {
    return <span className="gd-delta" data-tone="neutral" aria-label="Sem variação"><Minus aria-hidden="true" />0%</span>
  }
  const up = rounded > 0
  const good = up !== invert
  return (
    <span className="gd-delta" data-tone={good ? 'up' : 'down'} aria-label={`Variação de ${text}`}>
      {up ? <ArrowUpRight aria-hidden="true" /> : <ArrowDownRight aria-hidden="true" />}
      {text}
    </span>
  )
}
