import { Search } from 'lucide-react'
import { CONTACT_STATUSES, PROGRESS_LABEL } from '@shared/contract'
import { contactTone, TextInput } from '@/ui'
import { ChipGroup, type Chip } from './ChipGroup'
import { plural, type ProgressFilter, type StatusFilter } from './helpers'

export interface SiteFiltersProps {
  text: string
  onText: (text: string) => void
  progress: ProgressFilter
  onProgress: (progress: ProgressFilter) => void
  status: StatusFilter
  onStatus: (status: StatusFilter) => void
  progressCounts: Record<ProgressFilter, number>
  statusCounts: Record<StatusFilter, number>
  shown: number
  total: number
}

const TONE_OF = contactTone as Record<string, 'sent' | 'denied' | 'accepted'>

/** Search box plus the two filters, each option with how many sites it would show. */
export function SiteFilters({ text, onText, progress, onProgress, status, onStatus, progressCounts, statusCounts, shown, total }: SiteFiltersProps) {
  const progressChips: Chip<ProgressFilter>[] = [
    { value: 'todos', label: 'Todos', count: progressCounts.todos },
    { value: 'em_desenvolvimento', label: PROGRESS_LABEL.em_desenvolvimento, count: progressCounts.em_desenvolvimento },
    { value: 'concluido', label: PROGRESS_LABEL.concluido, count: progressCounts.concluido },
  ]
  const statusChips: Chip<StatusFilter>[] = [
    { value: 'todos', label: 'Todos', count: statusCounts.todos },
    { value: 'sem', label: 'Sem status', count: statusCounts.sem },
    ...CONTACT_STATUSES.map((s) => ({ value: s, label: s, count: statusCounts[s], tone: TONE_OF[s] })),
  ]

  return (
    <div className="gs-toolbar">
      <div className="gs-bar-row">
        <TextInput
          className="gs-search"
          aria-label="Buscar sites por nome, cliente, número ou endereço"
          placeholder="Buscar por nome, cliente, número ou endereço"
          prefix={<Search size={15} aria-hidden="true" />}
          value={text}
          onChange={(event) => onText(event.target.value)}
          autoComplete="off"
        />
        <div className="gs-group">
          <span className="gs-group-label" aria-hidden="true">Andamento</span>
          <ChipGroup label="Filtrar por andamento" value={progress} onChange={onProgress} chips={progressChips} />
        </div>
      </div>
      <div className="gs-bar-row">
        <div className="gs-group">
          <span className="gs-group-label" aria-hidden="true">Contato</span>
          <ChipGroup label="Filtrar por status de contato" value={status} onChange={onStatus} chips={statusChips} />
        </div>
        <span className="gs-result" role="status" aria-live="polite">
          {shown === total ? plural(total, 'site', 'sites') : `${shown} de ${plural(total, 'site', 'sites')}`}
        </span>
      </div>
    </div>
  )
}
