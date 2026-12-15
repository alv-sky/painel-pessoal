import type { ReactNode } from 'react'
import type { ContactStatus, SiteProgress } from '@shared/contract'

export type StatusTone = 'sent' | 'denied' | 'accepted' | 'progress' | 'done' | 'paid' | 'pending' | 'overdue' | 'neutral'

/** Tone of each contact status, so the three labels always look the same everywhere. */
export const contactTone: Record<ContactStatus, StatusTone> = {
  'mensagem enviada': 'sent',
  'proposta negada': 'denied',
  'proposta aceita': 'accepted',
}

/** Tone of each site progress ('em_desenvolvimento' or 'concluido'). */
export const progressTone: Record<SiteProgress, StatusTone> = {
  em_desenvolvimento: 'progress',
  concluido: 'done',
}

export interface StatusPillProps {
  tone?: StatusTone
  /** Printed exactly as given: never capitalised or changed. Use the contract's labels for contact statuses. */
  children: ReactNode
  /** The small dot before the label. */
  dot?: boolean
}

/** Tinted pill with a dot. Colour is never the only signal: the label always says the state. */
export function StatusPill({ tone = 'neutral', children, dot = true }: StatusPillProps) {
  return (
    <span className="gd-status" data-tone={tone}>
      {dot ? <i aria-hidden="true" /> : null}
      {children}
    </span>
  )
}
