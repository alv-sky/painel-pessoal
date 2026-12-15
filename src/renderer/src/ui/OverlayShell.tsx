import { useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Portal } from '@/lib/portal'
import { cx } from './cx'
import { IconButton } from './IconButton'
import { useOverlay } from './useOverlay'

export interface OverlayShellProps {
  kind: 'modal' | 'drawer'
  title: string
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  /** Escape and a click on the backdrop close it. */
  dismissible?: boolean
  /** An operation is running: the close button is disabled too, so its result or error is not lost. */
  busy?: boolean
  onClose: () => void
  className?: string
}

/** Shared frame of Modal and Drawer: backdrop, labelled dialog, focus trap, scrolling body, sticky footer. Mounted only while open. */
export function OverlayShell({ kind, title, description, children, footer, size = 'md', dismissible = true, busy = false, onClose, className }: OverlayShellProps) {
  const dialog = useRef<HTMLDivElement>(null)
  const pressedOnBackdrop = useRef(false)
  const titleId = useId()
  const descriptionId = useId()
  useOverlay(dialog, onClose, dismissible)

  return (
    <Portal>
      <div
        className="gd-overlay"
        data-side={kind === 'drawer' ? 'right' : undefined}
        onMouseDown={(event) => { pressedOnBackdrop.current = event.target === event.currentTarget }}
        onClick={(event) => { if (dismissible && pressedOnBackdrop.current && event.target === event.currentTarget) onClose() }}
      >
        <div
          ref={dialog}
          className={cx('gd-modal', className)}
          data-kind={kind}
          data-size={size}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={description ? descriptionId : undefined}
          tabIndex={-1}
        >
          <header className="gd-modal-head">
            <div>
              <h2 id={titleId}>{title}</h2>
              {description ? <p id={descriptionId}>{description}</p> : null}
            </div>
            <IconButton label="Fechar" icon={<X aria-hidden="true" />} size="sm" variant="ghost" tooltip={false} disabled={busy} onClick={onClose} />
          </header>
          <div className="gd-modal-body" data-overlay-body>{children}</div>
          {footer ? <footer className="gd-modal-foot">{footer}</footer> : null}
        </div>
      </div>
    </Portal>
  )
}
