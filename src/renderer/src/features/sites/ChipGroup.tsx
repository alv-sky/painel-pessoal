import { cx } from '@/ui'

export interface Chip<T extends string> {
  value: T
  label: string
  count?: number
  /** Contact status tone: adds the coloured dot used by the status pills. */
  tone?: 'sent' | 'denied' | 'accepted'
}

export interface ChipGroupProps<T extends string> {
  /** Accessible name of the group. */
  label: string
  value: T
  onChange: (value: T) => void
  chips: ReadonlyArray<Chip<T>>
  className?: string
}

/** Row of toggle buttons where exactly one is on. Wraps on narrow widths, unlike Segmented. */
export function ChipGroup<T extends string>({ label, value, onChange, chips, className }: ChipGroupProps<T>) {
  return (
    <div role="group" aria-label={label} className={cx('gs-chips', className)}>
      {chips.map((chip) => (
        <button
          key={chip.value}
          type="button"
          className="gs-chip gs-tone"
          data-tone={chip.tone}
          data-plain={chip.count === undefined ? '' : undefined}
          aria-pressed={chip.value === value}
          onClick={() => onChange(chip.value)}
        >
          {chip.tone ? <i className="gs-dot" aria-hidden="true" /> : null}
          {chip.label}
          {chip.count !== undefined ? <span className="gs-count">{chip.count}</span> : null}
        </button>
      ))}
    </div>
  )
}
