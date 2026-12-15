import { cloneElement, useCallback, useEffect, useId, useRef, useState, type FocusEvent, type MouseEvent, type ReactElement } from 'react'
import { Portal } from '@/lib/portal'
import { useFloatingStyle, type Placement } from './floating'

interface TriggerProps {
  onMouseEnter?: (event: MouseEvent<HTMLElement>) => void
  onMouseLeave?: (event: MouseEvent<HTMLElement>) => void
  onFocus?: (event: FocusEvent<HTMLElement>) => void
  onBlur?: (event: FocusEvent<HTMLElement>) => void
  onMouseDown?: (event: MouseEvent<HTMLElement>) => void
  'aria-describedby'?: string
}

export interface TooltipProps {
  label: string
  placement?: Placement
  /** One element that can take focus (a button, a link). It gets aria-describedby while the tip is shown. */
  children: ReactElement<TriggerProps>
}

/** Small label shown on hover and on keyboard focus. Escape or a click hides it. Not for essential information. */
export function Tooltip({ label, placement = 'top', children }: TooltipProps) {
  const id = useId()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [tip, setTip] = useState<HTMLElement | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const open = anchor !== null
  const style = useFloatingStyle(anchor, tip, open, placement)

  const hide = useCallback(() => { window.clearTimeout(timer.current); setAnchor(null) }, [])
  const show = useCallback((element: HTMLElement, delay: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setAnchor(element), delay)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') hide() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, hide])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const props = children.props
  return (
    <>
      {cloneElement(children, {
        onMouseEnter: (event) => { props.onMouseEnter?.(event); show(event.currentTarget, 350) },
        onMouseLeave: (event) => { props.onMouseLeave?.(event); hide() },
        onFocus: (event) => { props.onFocus?.(event); if (event.currentTarget.matches(':focus-visible')) show(event.currentTarget, 0) },
        onBlur: (event) => { props.onBlur?.(event); hide() },
        onMouseDown: (event) => { props.onMouseDown?.(event); hide() },
        'aria-describedby': open ? id : props['aria-describedby'],
      })}
      {open ? (
        <Portal>
          <div ref={setTip} id={id} role="tooltip" className="gd-tip" style={style}>{label}</div>
        </Portal>
      ) : null}
    </>
  )
}
