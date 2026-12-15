import type { ReactNode } from 'react'

export interface StatProps {
  label: ReactNode
  /** The big figure. Format money with formatBRL. */
  value: ReactNode
  /** Muted line under the value. */
  hint?: ReactNode
  /** Small icon next to the label. */
  icon?: ReactNode
  /** Shown before the hint, usually a <ChangeBadge />. */
  badge?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  /** Colours the value: positive (teal) or negative (red). */
  tone?: 'default' | 'positive' | 'negative'
}

/** A label, a big tabular figure and a hint. It has no frame: put it inside a GlassCard. */
export function Stat({ label, value, hint, icon, badge, size = 'md', tone = 'default' }: StatProps) {
  return (
    <div className="gd-stat" data-size={size} data-tone={tone}>
      <div className="gd-stat-label">{icon}{label}</div>
      <strong className="gd-stat-value">{value}</strong>
      {badge || hint ? <div className="gd-stat-foot">{badge}{hint ? <span>{hint}</span> : null}</div> : null}
    </div>
  )
}
