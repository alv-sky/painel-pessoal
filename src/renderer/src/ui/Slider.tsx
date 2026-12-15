import { useId, type CSSProperties } from 'react'
import { cx } from './cx'

export interface SliderProps {
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  /** Visible label. */
  label: string
  /** Text shown for the current value, for example (v) => `${v} px`. */
  format?: (value: number) => string
  disabled?: boolean
  className?: string
}

/** Range slider with a visible label and value. Arrow keys change it by `step`. */
export function Slider({ value, onChange, min, max, step = 1, label, format, disabled, className }: SliderProps) {
  const id = useId()
  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0
  const shown = format ? format(value) : String(value)
  return (
    <div className={cx('gd-slider', className)}>
      <div className="gd-slider-head">
        <label className="gd-label" htmlFor={id}>{label}</label>
        <output className="gd-slider-value" htmlFor={id}>{shown}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={shown}
        style={{ '--gd-fill': `${percent}%` } as CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  )
}
