import { GlassCard, PageHeader, Segmented, Skeleton } from '@/ui'
import { useData } from '@/lib'
import { ActivityCard } from '@/features/inicio/ActivityCard'
import { ChartCard } from '@/features/inicio/ChartCard'
import { FirstRun } from '@/features/inicio/FirstRun'
import { FunnelCard } from '@/features/inicio/FunnelCard'
import { GoalCard } from '@/features/inicio/GoalCard'
import { SavingsCard } from '@/features/inicio/SavingsCard'
import { Section } from '@/features/inicio/Section'
import { FollowUpCard, ReadyToContactCard } from '@/features/inicio/SiteLists'
import { BalanceCard, KpiCards } from '@/features/inicio/Summary'
import { UpcomingCard } from '@/features/inicio/UpcomingCard'
import { isFirstRun, useBase, usePeriod } from '@/features/inicio/base'
import { PERIODS, useOverview } from '@/features/inicio/overview'
import '@/features/inicio/inicio.css'

const SUBTITLE = 'Seu dinheiro e seus sites, de relance.'

function SummarySkeleton() {
  return (
    <>
      <GlassCard variant="raised" padding="lg"><div className="ini-skel"><Skeleton width={120} height={14} /><Skeleton width="70%" height={52} radius={12} /><Skeleton height={44} radius={14} /></div></GlassCard>
      <div className="ini-kpis">
        <GlassCard className="ini-kpi-lucros"><Skeleton height={64} radius={12} /></GlassCard>
        <GlassCard><Skeleton height={52} radius={12} /></GlassCard>
        <GlassCard><Skeleton height={52} radius={12} /></GlassCard>
      </div>
    </>
  )
}

export default function Inicio() {
  const [period, setPeriod] = usePeriod()
  const months = PERIODS.find((p) => p.value === period)?.months ?? 1
  const base = useBase()
  const overview = useOverview(months)

  // Wait for the first answer so a brand-new user never sees a flash of zeros before the welcome screen.
  if (base.data === undefined && base.loading) {
    return (
      <div className="gd-page ini">
        <PageHeader title="Início" subtitle={SUBTITLE} />
        <div className="ini-hero"><SummarySkeleton /></div>
      </div>
    )
  }
  if (base.data && isFirstRun(base.data)) {
    return (
      <div className="gd-page ini">
        <PageHeader title="Início" subtitle={SUBTITLE} />
        <FirstRun />
      </div>
    )
  }

  const switching = overview.loading && overview.data !== undefined && overview.data.months !== months

  return (
    <div className="gd-page ini">
      <PageHeader
        title="Início"
        subtitle={SUBTITLE}
        actions={<Segmented label="Período dos valores" size="sm" value={period} onChange={setPeriod} options={PERIODS.map((p) => ({ value: p.value, label: p.label }))} />}
      />

      <div className="ini-hero" data-switching={switching || undefined} aria-busy={switching}>
        <Section state={overview} skeleton={<SummarySkeleton />}>
          {(data) => <><BalanceCard overview={data} /><KpiCards overview={data} /></>}
        </Section>
      </div>

      <div className="ini-mid">
        <ChartCard state={overview} />
        <div className="ini-side">
          <GoalCard state={overview} />
          <SavingsCard />
          <FunnelCard state={base} />
        </div>
      </div>

      <div className="ini-lists">
        <UpcomingCard />
        <ReadyToContactCard state={base} />
        <FollowUpCard state={base} />
      </div>

      <ActivityCard state={base} />
    </div>
  )
}
