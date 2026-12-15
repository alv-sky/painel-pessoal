import { Target } from 'lucide-react'
import { ROUTES } from '@shared/contract'
import { currentMonth, formatMonthBR } from '@shared/dates'
import { formatBRL } from '@shared/money'
import { GlassCard, ProgressBar, Skeleton } from '@/ui'
import { useSettings, type DataState } from '@/lib'
import { MiniEmpty, Section } from './Section'
import type { Overview } from './overview'

function GoalProgress({ lucrosCents, goalCents }: { lucrosCents: number; goalCents: number }) {
  // Integer math: (2900 / 10000) * 100 is 28.999… in floating point and would show 28%.
  const percent = Math.floor((lucrosCents * 100) / goalCents)
  const reached = lucrosCents >= goalCents
  return (
    <div className="ini-goal">
      <div className="ini-goal-figures">
        <strong className="gd-num">{formatBRL(lucrosCents)}</strong>
        <span>de {formatBRL(goalCents)}</span>
      </div>
      <ProgressBar value={lucrosCents} max={goalCents} label="Lucros do mês em relação à meta" size="lg" />
      <p className="ini-goal-foot">
        <span className="gd-num">{percent}%</span>
        <span>{reached ? 'Meta batida neste mês.' : `Faltam ${formatBRL(goalCents - lucrosCents)}`}</span>
      </p>
    </div>
  )
}

/** This month's lucros against the monthly goal. The goal comes from the settings, so it updates when they change. */
export function GoalCard({ state }: { state: DataState<Overview> }) {
  const { settings } = useSettings()
  const goal = settings.monthlyGoalCents
  return (
    <GlassCard title="Meta do mês" subtitle={formatMonthBR(currentMonth())}>
      {goal === null || goal <= 0 ? (
        <MiniEmpty
          icon={<Target />}
          title="Sem meta definida"
          text="Defina uma meta de lucro mensal para acompanhar o progresso aqui."
          action={<a className="gd-btn" data-variant="secondary" data-size="sm" href={ROUTES.config}>Definir meta</a>}
        />
      ) : (
        <Section state={state} skeleton={<Skeleton height={64} radius={14} />}>
          {(overview) => <GoalProgress lucrosCents={overview.thisMonth.lucrosCents} goalCents={goal} />}
        </Section>
      )}
    </GlassCard>
  )
}
