import { useCallback, useEffect, useMemo, useState } from 'react'
import { Globe, Plus, SearchX, TriangleAlert } from 'lucide-react'
import { CONTACT_STATUSES, STATUS_MENSAGEM_ENVIADA, type Site } from '@shared/contract'
import { useData, useRoute, useSettings, useToast, useToday } from '@/lib'
import { Button, ConfirmDialog, EmptyState, GlassCard, PageHeader, Skeleton } from '@/ui'
import { ProfitDialog } from '@/features/sites/ProfitDialog'
import { SiteCard, type SiteHandlers } from '@/features/sites/SiteCard'
import { SiteDetail } from '@/features/sites/SiteDetail'
import { SiteFilters } from '@/features/sites/SiteFilters'
import { SiteFormDialog } from '@/features/sites/SiteForm'
import { WhatsAppDialog } from '@/features/sites/WhatsAppDialog'
import { applyFilters, NO_FILTERS, plural, progressFromParam, statusFromParam, statusParamOf, type Filters, type StatusFilter } from '@/features/sites/helpers'
import { useSiteActions } from '@/features/sites/useSiteActions'
import '@/features/sites/sites.css'

type FormState = { site: Site | null }

function SkeletonGrid() {
  return (
    <div className="gs-grid" aria-busy="true" aria-label="Carregando sites">
      {Array.from({ length: 6 }, (_, i) => (
        <GlassCard key={i} padding="none" enter={false} className="gs-card">
          <Skeleton className="gs-skel-preview" height="auto" radius={0} />
          <div className="gs-skel-body">
            <Skeleton width="62%" height={18} />
            <Skeleton width="45%" />
            <Skeleton width="38%" />
            <Skeleton width="55%" height={24} radius={999} />
            <Skeleton height={32} radius={999} />
          </div>
        </GlassCard>
      ))}
    </div>
  )
}

export default function Sites() {
  const { params, setParam, clearParam } = useRoute()
  const { settings } = useSettings()
  const toast = useToast()
  const { data, loading, error, reload } = useData(() => window.api.sites.list(), [], ['sites'])
  useToday() // re-renders on a new day, so "sem resposta há N dias" on the cards stays right

  const [text, setText] = useState('')
  // Both filters live in the route (?andamento=, ?status=) so links from Início open the list already filtered.
  const progress = progressFromParam(params.andamento)
  const status = statusFromParam(params.status)
  const filters = useMemo<Filters>(() => ({ text, progress, status }), [text, progress, status])

  const [form, setForm] = useState<FormState | null>(null)
  const [deleting, setDeleting] = useState<Site | null>(null)
  const [removingPreview, setRemovingPreview] = useState<Site | null>(null)
  const [replacingUpload, setReplacingUpload] = useState<Site | null>(null)
  const [whatsappConfirm, setWhatsappConfirm] = useState<Site | null>(null)
  const [whatsapp, setWhatsapp] = useState<Site | null>(null)
  const [profit, setProfit] = useState<Site | null>(null)

  const actions = useSiteActions(setProfit)

  // ?novo opens the create dialog, also when the page is already mounted.
  useEffect(() => {
    if (params.novo) setForm({ site: null })
  }, [params.novo])
  const closeForm = useCallback(() => {
    setForm(null)
    clearParam('novo')
  }, [clearParam])

  // ?site=<id> opens that site's detail; an id that does not exist is dropped.
  const detailId = params.site && /^\d+$/.test(params.site) ? Number(params.site) : null
  const detailSite = detailId !== null ? data?.find((s) => s.id === detailId) : undefined
  useEffect(() => {
    if (params.site === undefined) return
    if (detailId === null) {
      clearParam('site')
    } else if (data !== undefined && !loading && !detailSite) {
      toast.info('Esse site não existe mais.')
      clearParam('site')
    }
  }, [params.site, detailId, data, loading, detailSite, clearParam, toast])

  const sites = useMemo(() => data ?? [], [data])
  const visible = useMemo(() => applyFilters(sites, filters), [sites, filters])
  const progressCounts = useMemo(() => {
    const base = applyFilters(sites, filters, 'progress')
    return {
      todos: base.length,
      em_desenvolvimento: base.filter((s) => s.progress === 'em_desenvolvimento').length,
      concluido: base.filter((s) => s.progress === 'concluido').length,
    }
  }, [sites, filters])
  const statusCounts = useMemo(() => {
    const base = applyFilters(sites, filters, 'status')
    const counts = { todos: base.length, sem: base.filter((s) => s.contactStatus === null).length } as Record<StatusFilter, number>
    for (const s of CONTACT_STATUSES) counts[s] = base.filter((site) => site.contactStatus === s).length
    return counts
  }, [sites, filters])

  const handlers = useMemo<SiteHandlers>(() => ({
    onDetail: (site) => setParam('site', site.id),
    onEdit: (site) => setForm({ site }),
    onDelete: setDeleting,
    onRemovePreview: setRemovingPreview,
    onWhatsApp: (site) => {
      if (!site.whatsapp) return
      if (site.progress === 'concluido') setWhatsapp(site)
      else setWhatsappConfirm(site)
    },
    onCapture: (site) => {
      if (site.previewKind === 'upload') setReplacingUpload(site)
      else void actions.capture(site)
    },
  }), [setParam, actions])

  const clearFilters = () => {
    setText('')
    clearParam('andamento')
    clearParam('status')
  }

  const concluded = sites.filter((s) => s.progress === 'concluido').length
  const subtitle = data === undefined
    ? 'Os sites que você cria para clientes, com prévia e contato.'
    : sites.length === 0
      ? 'Os sites que você cria para clientes, com prévia e contato.'
      : `${plural(sites.length, 'site', 'sites')}: ${sites.length - concluded} em desenvolvimento e ${concluded} ${concluded === 1 ? 'concluído' : 'concluídos'}.`

  const hasFilters = text.trim() !== '' || progress !== 'todos' || status !== 'todos'

  return (
    <div className="gd-page">
      <PageHeader
        title="Sites"
        subtitle={subtitle}
        actions={<Button variant="primary" icon={<Plus />} onClick={() => setForm({ site: null })} data-testid="novo-site">Novo site</Button>}
      />

      {data === undefined && loading ? <SkeletonGrid /> : null}

      {data === undefined && !loading ? (
        <GlassCard enter={false}>
          <EmptyState
            icon={<TriangleAlert />}
            title="Não foi possível carregar os sites"
            text={error ?? 'Algo deu errado. Tente novamente.'}
            action={<Button onClick={reload}>Tentar de novo</Button>}
          />
        </GlassCard>
      ) : null}

      {data !== undefined && sites.length === 0 ? (
        <GlassCard enter={false}>
          <EmptyState
            icon={<Globe />}
            title="Nenhum site cadastrado ainda"
            text="Reúna aqui os sites que você faz para clientes, com endereço, prévia, andamento e contato por WhatsApp."
            action={<Button variant="primary" icon={<Plus />} onClick={() => setForm({ site: null })}>Adicionar o primeiro site</Button>}
          />
        </GlassCard>
      ) : null}

      {data !== undefined && sites.length > 0 ? (
        <>
          <GlassCard padding="sm" enter={false}>
            <SiteFilters
              text={text}
              onText={setText}
              progress={progress}
              onProgress={(next) => setParam('andamento', next === 'todos' ? null : next)}
              status={status}
              onStatus={(next) => setParam('status', statusParamOf(next))}
              progressCounts={progressCounts}
              statusCounts={statusCounts}
              shown={visible.length}
              total={sites.length}
            />
          </GlassCard>

          {error ? (
            <p className="gs-notice" role="alert">
              <TriangleAlert aria-hidden="true" />
              <span>Não foi possível atualizar a lista: {error}</span>
              <Button size="sm" onClick={reload}>Tentar de novo</Button>
            </p>
          ) : null}

          {visible.length === 0 ? (
            <GlassCard enter={false}>
              <EmptyState
                icon={<SearchX />}
                title="Nenhum site encontrado"
                text="Nenhum site combina com a busca e os filtros escolhidos."
                action={hasFilters ? <Button onClick={clearFilters}>Limpar filtros</Button> : undefined}
              />
            </GlassCard>
          ) : (
            <ul className="gs-grid" aria-label="Sites">
              {visible.map((site) => (
                <li key={site.id}>
                  <SiteCard site={site} followUpDays={settings.followUpDays} actions={actions} handlers={handlers} />
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}

      {detailSite ? (
        <SiteDetail site={detailSite} followUpDays={settings.followUpDays} actions={actions} handlers={handlers} onClose={() => clearParam('site')} />
      ) : null}

      {form ? <SiteFormDialog site={form.site} onClose={closeForm} /> : null}

      <ConfirmDialog
        open={deleting !== null}
        title="Excluir site"
        message={<>Excluir <strong>{deleting?.name}</strong>? O card e o histórico de status serão apagados (sem volta) e, se o site tiver uma pasta do projeto (ou for um arquivo dentro de <code>%USERPROFILE%\sites\projetos</code>), a pasta dele vai para a Lixeira do Windows.</>}
        confirmLabel="Excluir"
        danger
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return
          await window.api.sites.remove(deleting.id)
          if (detailId === deleting.id) clearParam('site')
          toast.success('Site excluído.')
        }}
      />

      <ConfirmDialog
        open={removingPreview !== null}
        title="Remover prévia"
        message={<>Remover a prévia de <strong>{removingPreview?.name}</strong>? {removingPreview?.previewKind === 'upload' ? 'A imagem que você enviou será apagada.' : 'Você pode capturar outra depois.'}</>}
        confirmLabel="Remover"
        danger
        onClose={() => setRemovingPreview(null)}
        onConfirm={async () => {
          if (!removingPreview) return
          await window.api.sites.removePreview(removingPreview.id)
          toast.success('Prévia removida.')
        }}
      />

      <ConfirmDialog
        open={replacingUpload !== null}
        title="Trocar a imagem pela captura?"
        message={<>A prévia de <strong>{replacingUpload?.name}</strong> é uma imagem que você enviou. Se a captura der certo, essa imagem será substituída pela captura e apagada. Se a captura falhar, ela continua como prévia.</>}
        confirmLabel="Capturar mesmo assim"
        danger
        onClose={() => setReplacingUpload(null)}
        onConfirm={() => { if (replacingUpload) void actions.capture(replacingUpload) }}
      />

      <ConfirmDialog
        open={whatsappConfirm !== null}
        title="Esse site ainda não está concluído"
        message={<><strong>{whatsappConfirm?.name}</strong> está em desenvolvimento. Quer preparar a mensagem de WhatsApp mesmo assim?</>}
        confirmLabel="Continuar"
        onClose={() => setWhatsappConfirm(null)}
        onConfirm={() => setWhatsapp(whatsappConfirm)}
      />

      {whatsapp ? (
        <WhatsAppDialog
          site={whatsapp}
          settings={settings}
          onMarkSent={(site) => actions.setStatus(site, STATUS_MENSAGEM_ENVIADA)}
          onClose={() => setWhatsapp(null)}
        />
      ) : null}

      {profit ? <ProfitDialog site={profit} onClose={() => setProfit(null)} /> : null}
    </div>
  )
}
