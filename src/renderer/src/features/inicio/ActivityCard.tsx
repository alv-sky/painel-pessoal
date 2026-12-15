import type { ReactNode } from 'react'
import { CalendarCheck, CircleCheck, Globe, History, MessageCircle, TrendingDown, TrendingUp } from 'lucide-react'
import { CONTACT_STATUSES, type ActivityItem, type ActivityType, type ContactStatus } from '@shared/contract'
import { formatDateTimeBR } from '@shared/dates'
import { formatBRL } from '@shared/money'
import { GlassCard, StatusPill, Table, TableBody, TableHead, Td, Th, Tr, contactTone } from '@/ui'
import type { DataState } from '@/lib'
import { ListSkeleton, MiniEmpty, Section } from './Section'
import type { Base } from './base'

const TYPES: Record<ActivityType, { label: string; icon: ReactNode; tone: 'pos' | 'neg' | 'info' | 'plain' }> = {
  lucro: { label: 'Lucro', icon: <TrendingUp />, tone: 'pos' },
  despesa: { label: 'Despesa', icon: <TrendingDown />, tone: 'neg' },
  fixa_paga: { label: 'Fixa paga', icon: <CalendarCheck />, tone: 'pos' },
  site_criado: { label: 'Site criado', icon: <Globe />, tone: 'plain' },
  site_concluido: { label: 'Site concluído', icon: <CircleCheck />, tone: 'pos' },
  status: { label: 'Contato', icon: <MessageCircle />, tone: 'info' },
}

function isContactStatus(value: string): value is ContactStatus {
  return (CONTACT_STATUSES as readonly string[]).includes(value)
}

/** A status change shows its label untouched in a pill; every other type shows its detail as text. */
function Detail({ item }: { item: ActivityItem }) {
  if (item.type !== 'status') return <span className="gd-ellipsis ini-detail" title={item.detail || undefined}>{item.detail || '—'}</span>
  return isContactStatus(item.detail)
    ? <StatusPill tone={contactTone[item.detail]}>{item.detail}</StatusPill>
    : <StatusPill tone="neutral">{item.detail}</StatusPill>
}

function Amount({ item }: { item: ActivityItem }) {
  if (item.amountCents === null) return <span className="gd-muted" aria-label="sem valor">—</span>
  // Same money format as everywhere else: formatBRL, with its "-R$" for what goes out.
  if (item.type === 'lucro') return <span className="gd-pos">+{formatBRL(item.amountCents)}</span>
  if (item.type === 'despesa' || item.type === 'fixa_paga') return <span>{formatBRL(-item.amountCents)}</span>
  return <span>{formatBRL(item.amountCents)}</span>
}

export function ActivityCard({ state }: { state: DataState<Base> }) {
  return (
    <GlassCard className="ini-activity" title="Atividade recente" subtitle="Lançamentos, despesas fixas pagas e mudanças nos sites">
      <Section state={state} skeleton={<ListSkeleton rows={5} />}>
        {({ activity }) => activity.length === 0 ? (
          <MiniEmpty icon={<History />} title="Nada por aqui ainda" text="Seus últimos lançamentos e movimentos nos sites aparecem aqui, do mais novo para o mais antigo." />
        ) : (
          <Table caption="Atividade recente">
            <TableHead>
              <tr>
                <Th>Tipo</Th>
                <Th>Título</Th>
                <Th>Detalhe</Th>
                <Th align="end">Valor</Th>
                <Th align="end">Data</Th>
              </tr>
            </TableHead>
            <TableBody>
              {activity.map((item) => {
                const type = TYPES[item.type] ?? { label: item.type, icon: null, tone: 'plain' as const }
                return (
                  <Tr key={item.id}>
                    <Td><span className="ini-type" data-tone={type.tone}><i aria-hidden="true">{type.icon}</i>{type.label}</span></Td>
                    <Td className="ini-title"><span className="gd-ellipsis" title={item.title}>{item.title}</span></Td>
                    <Td><Detail item={item} /></Td>
                    <Td numeric><Amount item={item} /></Td>
                    <Td numeric className="gd-muted">{formatDateTimeBR(item.at, true)}</Td>
                  </Tr>
                )
              })}
            </TableBody>
          </Table>
        )}
      </Section>
    </GlassCard>
  )
}
