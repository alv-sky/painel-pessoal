import { Minus } from 'lucide-react'
import { ChangeBadge } from '@/ui'

/** Change against the previous period. Without a basis it says "sem comparação" instead of a number. */
export function Delta({ value, invert = false }: { value: number | null | undefined; invert?: boolean }) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return <span className="gd-delta" data-tone="none" aria-label="Sem comparação com o período anterior"><Minus aria-hidden="true" />sem comparação</span>
  }
  return <ChangeBadge value={value} invert={invert} />
}
