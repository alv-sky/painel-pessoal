import type { ReactNode } from 'react'
import { OverlayShell } from './OverlayShell'

export interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  /** Muted line under the title. */
  description?: ReactNode
  children: ReactNode
  /** Buttons row, pinned to the bottom while the body scrolls. */
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  /** Escape and a click outside close it. Set false while something is being saved. Default true. */
  dismissible?: boolean
  /** An operation is running: also disables the close button. */
  busy?: boolean
  className?: string
}

/**
 * Centered dialog. Focus moves to the first field and is trapped, Escape closes, focus returns to the button that
 * opened it, and a tall body scrolls inside. Children are unmounted when closed, so form state starts fresh each time.
 */
export function Modal({ open, ...rest }: ModalProps) {
  return open ? <OverlayShell kind="modal" {...rest} /> : null
}
