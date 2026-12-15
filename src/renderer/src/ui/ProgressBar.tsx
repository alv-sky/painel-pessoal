export interface ProgressBarProps {
  value: number
  /** Value that means 100%. Default 100. */
  max?: number
  /** Accessible name, for example "Meta do mês". */
  label: string
  tone?: 'teal' | 'coral' | 'ochre' | 'blue' | 'ink'
  size?: 'sm' | 'md' | 'lg'
}

export function ProgressBar({ value, max = 100, label, tone = 'teal', size = 'md' }: ProgressBarProps) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  return (
    <span
      className="gd-progress"
      data-tone={tone}
      data-size={size}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(max, Math.max(0, value))}
    >
      <i style={{ inlineSize: `${ratio * 100}%` }} />
    </span>
  )
}
