import { useCallback, useEffect, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Ellipsis } from 'lucide-react'
import { Portal } from '@/lib/portal'
import { useFloatingStyle, type Placement } from './floating'
import { IconButton } from './IconButton'
import { useEscapeLayer } from './useOverlay'

export interface MenuItem {
  label: string
  icon?: ReactNode
  onSelect: () => void
  /** Red item, for destructive actions (the action itself should still ask for confirmation). */
  danger?: boolean
  disabled?: boolean
}

export interface MenuTriggerProps {
  ref: (element: HTMLButtonElement | null) => void
  onClick: () => void
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
  'aria-haspopup': 'menu'
  'aria-expanded': boolean
}

export interface MenuProps {
  /** Accessible name of the menu (and of the default "..." button). */
  label: string
  /** Items, with 'separator' between groups. */
  items: ReadonlyArray<MenuItem | 'separator'>
  /** Custom trigger: spread the given props on a button. Default: a round "..." icon button. */
  trigger?: (props: MenuTriggerProps) => ReactNode
  placement?: Placement
}

/** Dropdown menu. Arrow keys, Home, End, Enter, Escape (returns focus to the trigger) and outside click work. */
export function Menu({ label, items, trigger, placement = 'bottom-end' }: MenuProps) {
  const [open, setOpen] = useState(false)
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [popup, setPopup] = useState<HTMLDivElement | null>(null)
  const style = useFloatingStyle(anchor, popup, open, placement)

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false)
    if (returnFocus) anchor?.focus()
  }, [anchor])
  useEscapeLayer(open, () => close(true))

  useEffect(() => {
    if (!open || !popup) return
    popup.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus()
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (!popup.contains(target) && !anchor?.contains(target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, popup, anchor])

  const onTriggerKey = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setOpen(true) }
  }
  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const enabled = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)'))
    const index = enabled.indexOf(document.activeElement as HTMLElement)
    let next: HTMLElement | undefined
    if (event.key === 'ArrowDown') next = enabled[(index + 1) % enabled.length]
    else if (event.key === 'ArrowUp') next = enabled[(index - 1 + enabled.length) % enabled.length]
    else if (event.key === 'Home') next = enabled[0]
    else if (event.key === 'End') next = enabled[enabled.length - 1]
    else if (event.key === 'Tab') { close(false); return }
    if (!next) return
    event.preventDefault()
    next.focus()
  }

  const triggerProps: MenuTriggerProps = {
    ref: setAnchor,
    onClick: () => setOpen((value) => !value),
    onKeyDown: onTriggerKey,
    'aria-haspopup': 'menu',
    'aria-expanded': open,
  }

  return (
    <>
      {trigger ? trigger(triggerProps) : <IconButton label={label} icon={<Ellipsis aria-hidden="true" />} size="sm" variant="ghost" {...triggerProps} />}
      {open ? (
        <Portal>
          <div ref={setPopup} className="gd-menu gd-pop" role="menu" aria-label={label} style={style} onKeyDown={onMenuKey}>
            {items.map((item, index) => item === 'separator'
              ? <div key={`sep-${index}`} className="gd-menu-sep" role="separator" />
              : (
                <button
                  key={`${item.label}-${index}`}
                  type="button"
                  role="menuitem"
                  className="gd-menu-item"
                  data-danger={item.danger || undefined}
                  disabled={item.disabled}
                  onClick={() => { close(true); item.onSelect() }}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
          </div>
        </Portal>
      ) : null}
    </>
  )
}
