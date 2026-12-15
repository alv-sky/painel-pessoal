import { Globe } from 'lucide-react'
import { CONTACT_STATUSES, PROGRESS_LABEL, type Site } from '@shared/contract'
import { GlassCard, Skeleton } from '@/ui'
import { routeHref, type DataState } from '@/lib'
import { MiniEmpty, Section } from './Section'
import type { Base } from './base'

type Tone = 'teal' | 'coral' | 'blue' | 'ink'
interface Row { key: string; label: string; count: number; href: string; tone: Tone }

const STATUS_TONE: Record<(typeof CONTACT_STATUSES)[number], Tone> = {
  'mensagem enviada': 'blue',
  'proposta negada': 'coral',
  'proposta aceita': 'teal',
}

function funnelRows(sites: readonly Site[]): Row[] {
  return [
    { key: 'total', label: 'Total de sites', count: sites.length, href: routeHref('sites'), tone: 'ink' },
    {
      key: 'concluido',
      label: PROGRESS_LABEL.concluido,
      count: sites.filter((s) => s.progress === 'concluido').length,
      href: routeHref('sites', { andamento: 'concluido' }),
      tone: 'teal',
    },
    ...CONTACT_STATUSES.map((status) => ({
      key: status,
      label: status,
      count: sites.filter((s) => s.contactStatus === status).length,
      href: routeHref('sites', { status }),
      tone: STATUS_TONE[status],
    })),
  ]
}

/** How the sites move from built to a closed deal. Each row opens the Sites page filtered by that label. */
export function FunnelCard({ state }: { state: DataState<Base> }) {
  return (
    <GlassCard title="Funil de sites" subtitle="Do site pronto à proposta aceita">
      <Section state={state} skeleton={<div className="ini-skel"><Skeleton height={26} radius={10} /><Skeleton height={26} radius={10} /><Skeleton height={26} radius={10} /></div>}>
        {({ sites }) => {
          if (sites.length === 0) {
            return (
              <MiniEmpty
                icon={<Globe />}
                title="Nenhum site ainda"
                text="Cadastre seus sites para acompanhar cada contato até a proposta aceita."
                action={<a className="gd-btn" data-variant="secondary" data-size="sm" href={routeHref('sites', { novo: 1 })}>Adicionar site</a>}
              />
            )
          }
          const rows = funnelRows(sites)
          const total = sites.length
          return (
            <ul className="ini-funnel">
              {rows.map((row) => (
                <li key={row.key}>
                  <a href={row.href} title={`Ver sites: ${row.label}`}>
                    <span className="ini-funnel-label">{row.label}</span>
                    <b className="gd-num">{row.count}</b>
                    <span className="ini-funnel-bar" aria-hidden="true">
                      <i data-tone={row.tone} style={{ inlineSize: row.count > 0 ? `${Math.max(4, (row.count / total) * 100)}%` : '0%' }} />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )
        }}
      </Section>
    </GlassCard>
  )
}
