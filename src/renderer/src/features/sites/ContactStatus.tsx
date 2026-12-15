import { X } from 'lucide-react'
import { CONTACT_STATUSES, type ContactStatus } from '@shared/contract'
import { Button, contactTone, StatusPill } from '@/ui'

const TONE_OF = contactTone as Record<string, 'sent' | 'denied' | 'accepted'>

interface ContactControlProps {
  status: ContactStatus | null
  disabled?: boolean
  onSet: (status: ContactStatus | null) => void
}

/**
 * Card control: the three statuses side by side as toggles, so one click sets or changes the status, and a click on
 * the current one clears it (it shows a small × for that). Same size on every card, whatever the status.
 */
export function ContactChips({ status, disabled, onSet, siteName }: ContactControlProps & { siteName: string }) {
  return (
    <div className="gs-cchips" role="group" aria-label={`Status de contato de ${siteName}`}>
      {CONTACT_STATUSES.map((s) => {
        const on = s === status
        return (
          <button
            key={s}
            type="button"
            className="gs-cchip gs-tone"
            data-tone={TONE_OF[s]}
            aria-pressed={on}
            disabled={disabled}
            title={on ? 'Clique para limpar o status' : `Marcar como ${s}`}
            onClick={() => onSet(on ? null : s)}
          >
            {on ? <StatusPill tone={contactTone[s]}>{s}</StatusPill> : <><i className="gs-dot" aria-hidden="true" /><span>{s}</span></>}
            {on ? <X className="gs-cchip-x" aria-hidden="true" /> : null}
          </button>
        )
      })}
    </div>
  )
}

/** Detail view control: the three statuses side by side, one click each, plus a way to clear. */
export function StatusPicker({ status, disabled, onSet }: ContactControlProps) {
  return (
    <div className="gs-picker" role="group" aria-label="Status de contato">
      {CONTACT_STATUSES.map((s) => (
        <button
          key={s}
          type="button"
          className="gs-chip gs-tone"
          data-tone={TONE_OF[s]}
          aria-pressed={s === status}
          disabled={disabled}
          onClick={() => { if (s !== status) onSet(s) }}
        >
          <i className="gs-dot" aria-hidden="true" />
          {s}
        </button>
      ))}
      <Button size="sm" variant="ghost" disabled={disabled || status === null} onClick={() => onSet(null)}>Limpar status</Button>
    </div>
  )
}
