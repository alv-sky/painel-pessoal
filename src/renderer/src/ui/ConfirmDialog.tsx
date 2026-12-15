import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'
import { errorMessage } from '@/lib/errors'
import { Button } from './Button'
import { OverlayShell } from './OverlayShell'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  /** What will happen. For deletes say what is removed and that it cannot be undone. */
  message: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** Red confirm button, for destructive actions. */
  danger?: boolean
  /** May be async: the button shows a spinner meanwhile. The dialog closes when it resolves and stays open, showing the message, when it throws. */
  onConfirm: () => void | Promise<void>
  /** Called on cancel, Escape, backdrop click and after a successful confirm. */
  onClose: () => void
}

function ConfirmBody({ title, message, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', danger, onConfirm, onClose }: Omit<ConfirmDialogProps, 'open'>) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const alive = useRef(true)
  useEffect(() => () => { alive.current = false }, [])

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await onConfirm()
      onClose()
    } catch (err) {
      if (alive.current) setError(errorMessage(err))
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  return (
    <OverlayShell
      kind="modal"
      size="sm"
      title={title}
      dismissible={!busy}
      busy={busy}
      onClose={onClose}
      footer={(
        <>
          {/* Focus starts on Cancel, so an accidental Enter never deletes anything. */}
          <Button variant="secondary" data-autofocus="" disabled={busy} onClick={onClose}>{cancelLabel}</Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={confirm}>{confirmLabel}</Button>
        </>
      )}
    >
      <div className="gd-confirm-text">{message}</div>
      {error ? <p className="gd-error" role="alert" style={{ marginBlockStart: 12 }}><CircleAlert aria-hidden="true" />{error}</p> : null}
    </OverlayShell>
  )
}

/** Yes/no question before something that matters. Every delete in the app goes through one. */
export function ConfirmDialog({ open, ...rest }: ConfirmDialogProps) {
  return open ? <ConfirmBody {...rest} /> : null
}
