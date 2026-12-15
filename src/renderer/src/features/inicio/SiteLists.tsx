import { ChevronRight, MessageCircle, Send } from 'lucide-react'
import { STATUS_MENSAGEM_ENVIADA, type Site } from '@shared/contract'
import { formatWhatsApp } from '@shared/phone'
import { GlassCard } from '@/ui'
import { routeHref, useSettings, type DataState } from '@/lib'
import { ListSkeleton, MiniEmpty, Section } from './Section'
import type { Base } from './base'
import { agoLabel, needingFollowUp, readyToContact } from './siteRules'

const LIMIT = 5

function SiteLink({ site, side }: { site: Site; side?: string }) {
  return (
    <a className="ini-item ini-item-link" href={routeHref('sites', { site: site.id })}>
      <span className="ini-item-main">
        <strong className="gd-ellipsis">{site.name}</strong>
        <small className="gd-ellipsis">{site.clientName || formatWhatsApp(site.whatsapp)}</small>
      </span>
      {side ? <span className="ini-item-side">{side}</span> : null}
      <ChevronRight aria-hidden="true" />
    </a>
  )
}

function MoreLink({ count }: { count: number }) {
  if (count <= 0) return null
  return <a className="ini-more" href={routeHref('sites')}>e mais {count} {count === 1 ? 'site' : 'sites'}</a>
}

export function ReadyToContactCard({ state }: { state: DataState<Base> }) {
  return (
    <GlassCard title="Sites prontos para contato" subtitle="Concluídos, com WhatsApp e sem contato feito">
      <Section state={state} skeleton={<ListSkeleton />}>
        {({ sites }) => {
          const ready = readyToContact(sites)
          if (ready.length === 0) {
            return <MiniEmpty icon={<Send />} title="Ninguém esperando" text="Sites concluídos com número de WhatsApp e sem status de contato aparecem aqui." />
          }
          return (
            <>
              <ul className="ini-list">
                {ready.slice(0, LIMIT).map((site) => <li key={site.id}><SiteLink site={site} side={formatWhatsApp(site.whatsapp)} /></li>)}
              </ul>
              <MoreLink count={ready.length - LIMIT} />
            </>
          )
        }}
      </Section>
    </GlassCard>
  )
}

export function FollowUpCard({ state }: { state: DataState<Base> }) {
  const { settings } = useSettings()
  const days = settings.followUpDays
  return (
    <GlassCard title="Retomar contato" subtitle={`Com “${STATUS_MENSAGEM_ENVIADA}” há mais de ${days} ${days === 1 ? 'dia' : 'dias'}, sem resposta`}>
      <Section state={state} skeleton={<ListSkeleton />}>
        {({ sites }) => {
          const due = needingFollowUp(sites, days)
          if (due.length === 0) {
            return <MiniEmpty icon={<MessageCircle />} title="Nada para retomar" text="Quando uma mensagem enviada passar do prazo sem resposta, o site aparece aqui." />
          }
          return (
            <>
              <ul className="ini-list">
                {due.slice(0, LIMIT).map(({ site, daysAgo }) => <li key={site.id}><SiteLink site={site} side={agoLabel(daysAgo)} /></li>)}
              </ul>
              <MoreLink count={due.length - LIMIT} />
            </>
          )
        }}
      </Section>
    </GlassCard>
  )
}
