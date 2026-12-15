import { GlassCard, Skeleton } from '@/ui'
import type { DataState } from '@/lib'
import { ChartEmpty, ChartLegend, RevenueChart } from './RevenueChart'
import { Section } from './Section'
import type { Overview } from './overview'

export function ChartCard({ state }: { state: DataState<Overview> }) {
  return (
    <GlassCard className="ini-chart-card" title="Lucros e gastos por mês" subtitle="Gastos somam despesas e despesas fixas" action={<ChartLegend />}>
      <Section state={state} skeleton={<Skeleton height={224} radius={14} />}>
        {(overview) => overview.chart.some((p) => p.lucrosCents > 0 || p.gastosCents > 0)
          ? <RevenueChart key={overview.chart.length} points={overview.chart} />
          : <ChartEmpty months={overview.chart.length || 6} />}
      </Section>
    </GlassCard>
  )
}
