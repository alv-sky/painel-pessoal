import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react'
import { errorMessage } from './errors'
import { Portal } from './portal'

type ToastKind = 'success' | 'error' | 'info'
interface ToastItem { id: number; kind: ToastKind; message: string }

export interface ToastApi {
  success(message: string): void
  /** Accepts a message or anything that was thrown (the message of an Error is shown). */
  error(messageOrError: unknown): void
  info(message: string): void
}

const ToastContext = createContext<ToastApi | null>(null)
const MAX_VISIBLE = 4
const DURATION: Record<ToastKind, number> = { success: 4000, info: 5000, error: 8000 }
const ICON = { success: CircleCheck, error: CircleAlert, info: Info } as const

function ToastView({ item, onDismiss }: { item: ToastItem; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (paused) return
    const timer = window.setTimeout(() => onDismiss(item.id), DURATION[item.kind])
    return () => window.clearTimeout(timer)
  }, [paused, item.id, item.kind, onDismiss])
  const Icon = ICON[item.kind]
  return (
    <div
      className="gd-toast"
      data-kind={item.kind}
      role={item.kind === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <Icon aria-hidden="true" />
      <span>{item.message}</span>
      <button type="button" className="gd-icon-btn" data-size="sm" data-variant="ghost" aria-label="Fechar aviso" onClick={() => onDismiss(item.id)}>
        <X aria-hidden="true" />
      </button>
    </div>
  )
}

/** Provides useToast() and renders the toast stack (in the themed shell root, through Portal). Mounted once in App. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => setItems((list) => list.filter((t) => t.id !== id)), [])
  const push = useCallback((kind: ToastKind, message: string) => {
    setItems((list) => [...list, { id: nextId.current++, kind, message }].slice(-MAX_VISIBLE))
  }, [])

  const api = useMemo<ToastApi>(() => ({
    success: (message) => push('success', message),
    error: (value) => push('error', errorMessage(value)),
    info: (message) => push('info', message),
  }), [push])

  return (
    <ToastContext value={api}>
      {children}
      <Portal>
        <div className="gd-toasts" aria-live="polite">
          {items.map((item) => <ToastView key={item.id} item={item} onDismiss={dismiss} />)}
        </div>
      </Portal>
    </ToastContext>
  )
}

/** useToast().success("Salvo."), .error(err) and .info("...") */
export function useToast(): ToastApi {
  const api = useContext(ToastContext)
  if (!api) throw new Error('useToast must be used inside <ToastProvider>')
  return api
}
