const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

/** Axis label for an amount in cents: "R$ 2,5 mil". */
export function formatAxisCents(cents: number): string {
  return cents === 0 ? 'R$ 0' : `R$ ${compact.format(cents / 100)}`
}

/** A round top value and step so the axis has at most about four intervals. */
export function niceScale(maxCents: number): { top: number; step: number } {
  const rough = Math.max(maxCents, 1) / 4
  const pow = 10 ** Math.floor(Math.log10(rough))
  const frac = rough / pow
  const mult = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 2.5 ? 2.5 : frac <= 5 ? 5 : 10
  const step = Math.max(1, mult * pow)
  return { top: Math.ceil(maxCents / step) * step, step }
}

/** A bar with rounded top corners, as an SVG path. */
export function barPath(x: number, y: number, w: number, h: number, radius: number): string {
  const r = Math.max(0, Math.min(radius, w / 2, h))
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}
