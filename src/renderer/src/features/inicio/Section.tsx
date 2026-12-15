import type { ReactNode } from 'react'
import { RotateCw, TriangleAlert } from 'lucide-react'
import { Button, EmptyState, Skeleton } from '@/ui'
import type { DataState } from '@/lib'

export function ErrorBlock({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <EmptyState
      icon={<TriangleAlert />}
      title="Não foi possível carregar"
      text={message}
      action={<Button size="sm" icon={<RotateCw />} onClick={onRetry}>Tentar de novo</Button>}
    />
  )
}

/** Skeleton rows for a list card while it loads. */
export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="ini-skel" role="status" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} height={34} radius={12} />)}
    </div>
  )
}

/**
 * The loading, error and content states of one piece of data. The skeleton shows only before the first answer,
 * so a reload (after a change) never flickers. A failed reload keeps the old content and says so below it.
 */
export function Section<T>({ state, skeleton, children }: { state: DataState<T>; skeleton: ReactNode; children: (data: T) => ReactNode }) {
  if (state.data === undefined) {
    if (state.error) return <ErrorBlock message={state.error} onRetry={state.reload} />
    return <>{skeleton}</>
  }
  return (
    <>
      {children(state.data)}
      {state.error ? (
        <p className="ini-inline-error" role="alert">
          {state.error}{' '}
          <button type="button" onClick={state.reload}>Tentar de novo</button>
        </p>
      ) : null}
    </>
  )
}

/** A short empty message for a small list card: what the card is for and what to do. */
export function MiniEmpty({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="ini-mini-empty">
      <span aria-hidden="true">{icon}</span>
      <strong>{title}</strong>
      <p>{text}</p>
      {action}
    </div>
  )
}
