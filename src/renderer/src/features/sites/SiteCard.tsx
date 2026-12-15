import { useId } from 'react'
import { Banknote, Check, Clock, MessageCircle, PanelRightOpen, Pencil, RotateCcw, Phone, Trash2, User } from 'lucide-react'
import { PROGRESS_LABEL, STATUS_PROPOSTA_NEGADA, type Site } from '@shared/contract'
import { formatBRL } from '@shared/money'
import { formatDateBR } from '@shared/dates'
import { formatWhatsApp } from '@shared/phone'
import { Button, GlassCard, IconButton, Menu, progressTone, StatusPill, type MenuItem } from '@/ui'
import { ContactChips } from './ContactStatus'
import { daysWithoutAnswer, plural } from './helpers'
import { PreviewBox } from './PreviewBox'
import type { SiteActions } from './useSiteActions'

/** What a card (and the detail view) can ask the page to do. Dialogs live in the page. */
export interface SiteHandlers {
  onDetail: (site: Site) => void
  onEdit: (site: Site) => void
  onDelete: (site: Site) => void
  onWhatsApp: (site: Site) => void
  onRemovePreview: (site: Site) => void
  /** "Atualizar prévia": asks first when the capture would replace an image the user uploaded. */
  onCapture: (site: Site) => void
}

export interface SiteCardProps {
  site: Site
  followUpDays: number
  actions: SiteActions
  handlers: SiteHandlers
}

export function SiteCard({ site, followUpDays, actions, handlers }: SiteCardProps) {
  const hintId = useId()
  const busy = actions.busy.has(site.id)
  const done = site.progress === 'concluido'
  const hasNumber = site.whatsapp !== ''
  const waiting = daysWithoutAnswer(site, followUpDays)

  const menuItems: Array<MenuItem | 'separator'> = [
    { label: 'Editar', icon: <Pencil />, onSelect: () => handlers.onEdit(site) },
    ...(done
      ? [{ label: 'Voltar para Em desenvolvimento', icon: <RotateCcw />, onSelect: () => void actions.toggleProgress(site) } satisfies MenuItem]
      : [{ label: 'Enviar WhatsApp', icon: <MessageCircle />, onSelect: () => handlers.onWhatsApp(site), disabled: !hasNumber } satisfies MenuItem]),
    'separator',
    { label: 'Excluir', icon: <Trash2 />, onSelect: () => handlers.onDelete(site), danger: true },
  ]

  return (
    <GlassCard as="article" padding="none" enter={false} className="gs-card" data-quiet={site.contactStatus === STATUS_PROPOSTA_NEGADA ? '' : undefined} aria-label={site.name}>
      <PreviewBox
        site={site}
        capturing={actions.capturing.has(site.id)}
        onOpen={() => void actions.openSite(site)}
        onCapture={() => handlers.onCapture(site)}
        onUpload={() => void actions.upload(site)}
        onRemove={() => handlers.onRemovePreview(site)}
      />
      <div className="gs-body">
        <button type="button" className="gs-name gd-ellipsis" onClick={() => handlers.onDetail(site)} title={`${site.name}: ver detalhes`}>{site.name}</button>

        <div className="gs-meta">
          <div className="gs-meta-line" title={site.clientName || undefined}>
            <User aria-hidden="true" />
            {site.clientName ? <span>{site.clientName}</span> : <span>Sem cliente</span>}
          </div>
          <div className="gs-meta-line">
            <Phone aria-hidden="true" />
            {hasNumber ? <span>{formatWhatsApp(site.whatsapp)}</span> : <span>Sem WhatsApp</span>}
          </div>
          {site.priceCents !== null || site.deliveryDate ? (
            <div className="gs-meta-line">
              <Banknote aria-hidden="true" />
              <span>
                {site.priceCents !== null ? formatBRL(site.priceCents) : null}
                {site.priceCents !== null && site.deliveryDate ? ' · ' : null}
                {site.deliveryDate ? `entrega ${formatDateBR(site.deliveryDate)}` : null}
              </span>
            </div>
          ) : null}
        </div>

        <div className="gs-pills">
          <button
            type="button"
            className="gs-pillbtn"
            disabled={busy}
            onClick={() => void actions.toggleProgress(site)}
            aria-label={`Andamento: ${PROGRESS_LABEL[site.progress]}. Mudar para ${PROGRESS_LABEL[done ? 'em_desenvolvimento' : 'concluido']}`}
            title={`Mudar para ${PROGRESS_LABEL[done ? 'em_desenvolvimento' : 'concluido']}`}
          >
            <StatusPill tone={progressTone[site.progress]}>{PROGRESS_LABEL[site.progress]}</StatusPill>
          </button>
        </div>
        <ContactChips siteName={site.name} status={site.contactStatus} disabled={busy} onSet={(status) => void actions.setStatus(site, status)} />
        {waiting !== null ? (
          <p className="gs-followup"><Clock aria-hidden="true" />sem resposta há {plural(waiting, 'dia', 'dias')}</p>
        ) : null}

        <div className="gs-actions">
          {done ? (
            <Button
              variant="primary"
              size="sm"
              icon={<MessageCircle />}
              disabled={!hasNumber}
              aria-describedby={hasNumber ? undefined : hintId}
              onClick={() => handlers.onWhatsApp(site)}
              data-testid={`site-${site.id}-whatsapp`}
            >
              Enviar WhatsApp
            </Button>
          ) : (
            <Button size="sm" icon={<Check />} loading={busy} onClick={() => void actions.toggleProgress(site)} data-testid={`site-${site.id}-concluir`}>
              Marcar concluído
            </Button>
          )}
          <IconButton label="Ver detalhes" icon={<PanelRightOpen />} size="sm" onClick={() => handlers.onDetail(site)} data-testid={`site-${site.id}-detalhes`} />
          <Menu label={`Mais ações de ${site.name}`} items={menuItems} />
        </div>
        {done && !hasNumber ? (
          <p className="gs-hint" id={hintId}>
            Sem número de WhatsApp. <button type="button" className="gs-link" onClick={() => handlers.onEdit(site)}>Adicionar número</button>
          </p>
        ) : null}
      </div>
    </GlassCard>
  )
}
