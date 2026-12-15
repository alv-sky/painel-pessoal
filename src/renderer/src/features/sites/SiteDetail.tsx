import type { ReactNode } from 'react'
import { FileCode, Globe, MessageCircle, Pencil, Trash2 } from 'lucide-react'
import { PROGRESS_LABEL, type Site, type SiteProgress } from '@shared/contract'
import { formatDateBR, formatDateTimeBR } from '@shared/dates'
import { formatBRL } from '@shared/money'
import { formatWhatsApp } from '@shared/phone'
import { useData } from '@/lib'
import { Button, contactTone, Drawer, EmptyState, Segmented, Skeleton, StatusPill } from '@/ui'
import { StatusPicker } from './ContactStatus'
import { daysWithoutAnswer, plural } from './helpers'
import { PreviewBox } from './PreviewBox'
import type { SiteHandlers } from './SiteCard'
import type { SiteActions } from './useSiteActions'

const PROGRESS_OPTIONS = (['em_desenvolvimento', 'concluido'] as const).map((value) => ({ value, label: PROGRESS_LABEL[value] }))

export interface SiteDetailProps {
  site: Site
  followUpDays: number
  actions: SiteActions
  handlers: SiteHandlers
  onClose: () => void
}

function Row({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd className={className}>{children}</dd>
    </>
  )
}

function Empty({ children }: { children: string }) {
  return <span className="gs-empty">{children}</span>
}

function History({ siteId }: { siteId: number }) {
  const { data, loading, error, reload } = useData(() => window.api.sites.history(siteId), [siteId], ['sites'])

  if (data === undefined && loading) {
    return <div className="gd-stack" aria-busy="true"><Skeleton height={20} /><Skeleton height={20} width="80%" /></div>
  }
  if (data === undefined) {
    return <EmptyState title="Não foi possível carregar o histórico" text={error ?? undefined} action={<Button size="sm" onClick={reload}>Tentar de novo</Button>} />
  }
  if (data.length === 0) return <p className="gs-hint">Nenhuma mudança de status ainda. Quando você definir um status, ele aparece aqui com a data.</p>
  return (
    <ol className="gs-history">
      {data.map((event) => (
        <li key={event.id}>
          {event.status ? <StatusPill tone={contactTone[event.status]}>{event.status}</StatusPill> : <StatusPill tone="neutral">status removido</StatusPill>}
          <time dateTime={event.at}>{formatDateTimeBR(event.at, true)}</time>
        </li>
      ))}
    </ol>
  )
}

/** Side panel with every field of a site, the larger preview, quick controls and the status history. */
export function SiteDetail({ site, followUpDays, actions, handlers, onClose }: SiteDetailProps) {
  const busy = actions.busy.has(site.id)
  const hasNumber = site.whatsapp !== ''
  const hasSource = site.source.trim() !== ''
  const waiting = daysWithoutAnswer(site, followUpDays)

  return (
    <Drawer
      open
      size="md"
      title={site.name}
      description={site.clientName || 'Sem cliente'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" icon={<Trash2 />} onClick={() => handlers.onDelete(site)} className="gs-delete">Excluir</Button>
          <Button icon={<Pencil />} onClick={() => handlers.onEdit(site)}>Editar</Button>
          <Button variant="primary" icon={<MessageCircle />} disabled={!hasNumber} title={hasNumber ? undefined : 'Adicione um WhatsApp ao site para enviar a mensagem.'} onClick={() => handlers.onWhatsApp(site)}>Enviar WhatsApp</Button>
        </>
      }
    >
      <div className="gs-detail">
        <PreviewBox
          large
          site={site}
          capturing={actions.capturing.has(site.id)}
          onOpen={() => void actions.openSite(site)}
          onCapture={() => handlers.onCapture(site)}
          onUpload={() => void actions.upload(site)}
          onRemove={() => handlers.onRemovePreview(site)}
        />

        <section className="gs-section" aria-label="Andamento">
          <h3>Andamento</h3>
          <div>
            <Segmented<SiteProgress>
              label="Andamento do site"
              value={site.progress}
              options={PROGRESS_OPTIONS}
              onChange={(value) => { if (!busy && value !== site.progress) void actions.toggleProgress(site) }}
            />
          </div>
        </section>

        <section className="gs-section" aria-label="Contato">
          <h3>Contato</h3>
          <StatusPicker status={site.contactStatus} disabled={busy} onSet={(status) => void actions.setStatus(site, status)} />
          {waiting !== null ? <p className="gs-followup">sem resposta há {plural(waiting, 'dia', 'dias')}</p> : null}
        </section>

        <section className="gs-section" aria-label="Dados do site">
          <h3>Dados</h3>
          <dl className="gs-dl">
            <Row label="Endereço">
              {hasSource ? (
                <span className="gs-address">
                  {site.sourceType === 'url' ? <Globe aria-hidden="true" /> : <FileCode aria-hidden="true" />}
                  <button type="button" onClick={() => void actions.openSite(site)} title="Abrir no navegador">{site.source}</button>
                </span>
              ) : <Empty>Sem endereço</Empty>}
            </Row>
            <Row label="Tipo">{site.sourceType === 'url' ? 'Endereço na internet' : 'Arquivo HTML local'}</Row>
            <Row label="Cliente">{site.clientName || <Empty>Não informado</Empty>}</Row>
            <Row label="WhatsApp">{hasNumber ? formatWhatsApp(site.whatsapp) : <Empty>Não informado</Empty>}</Row>
            <Row label="Valor">{site.priceCents !== null ? formatBRL(site.priceCents) : <Empty>Não informado</Empty>}</Row>
            <Row label="Entrega">{site.deliveryDate ? formatDateBR(site.deliveryDate) : <Empty>Sem data</Empty>}</Row>
            <Row label="Observações" className="gs-notes">{site.notes || <Empty>Nenhuma</Empty>}</Row>
            <Row label="Cadastrado em">{formatDateTimeBR(site.createdAt, true)}</Row>
            {site.contactStatusAt ? <Row label="Status mudou em">{formatDateTimeBR(site.contactStatusAt, true)}</Row> : null}
          </dl>
        </section>

        <section className="gs-section" aria-label="Histórico de status">
          <h3>Histórico de status</h3>
          <History siteId={site.id} />
        </section>
      </div>
    </Drawer>
  )
}
