import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cx } from './cx'

export interface SegmentedOption<T extends string> {
  value: T
  label: ReactNode
  icon?: ReactNode
  disabled?: boolean
}

export interface SegmentedProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: ReadonlyArray<SegmentedOption<T>>
  /** Accessible name of the group (not shown). */
  label: string
  size?: 'sm' | 'md'
  className?: string
}

/** Pill control with one selected option (a radio group). Arrow keys move and select. */
export function Segmented<T extends string>({ value, onChange, options, label, size = 'md', className }: SegmentedProps<T>) {
  const group = useRef<HTMLDivElement>(null)

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    const enabled = options.filter((option) => !option.disabled)
    if (enabled.length === 0) return
    const index = enabled.findIndex((option) => option.value === value)
    let next: SegmentedOption<T> | undefined
    if (event.key in keys) next = enabled[(index + keys[event.key]! + enabled.length) % enabled.length]
    else if (event.key === 'Home') next = enabled[0]
    else if (event.key === 'End') next = enabled[enabled.length - 1]
    if (!next) return
    event.preventDefault()
    onChange(next.value)
    const target = next.value
    requestAnimationFrame(() => group.current?.querySelector<HTMLElement>(`[data-value="${CSS.escape(target)}"]`)?.focus())
  }

  return (
    <div ref={group} className={cx('gd-seg', className)} data-size={size} role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            data-value={option.value}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
          >
            {option.icon}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
