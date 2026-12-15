export interface SpinnerProps {
  /** Font-size based: 1.2em by default. */
  size?: number
  /** Accessible text. Without it the spinner is decorative (hidden from screen readers). */
  label?: string
}

export function Spinner({ size, label }: SpinnerProps) {
  const style = size ? { fontSize: size / 1.2 } : undefined
  return label
    ? <span className="gd-spinner" role="status" aria-label={label} style={style} />
    : <span className="gd-spinner" aria-hidden="true" style={style} />
}
