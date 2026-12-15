import { PiggyBank } from 'lucide-react'
import { ROUTES } from '@shared/contract'
import { formatBRL } from '@shared/money'
import { GlassCard, Skeleton } from '@/ui'
import { useData } from '@/lib'
import { MiniEmpty, Section } from './Section'

/** Total guardado nas Economias. Atualiza quando Finanças muda (guardar e retirar avisam 'finance'). */
export function SavingsCard() {
  const state = useData(() => window.api.savings.list(), [], ['finance'])
  return (
    <GlassCard title="Economias" subtitle="Total guardado" action={<a className="gd-btn" data-variant="ghost" data-size="sm" href={ROUTES.economias}>Ver</a>}>
      <Section state={state} skeleton={<Skeleton height={40} radius={12} />}>
        {(list) => list.length === 0 ? (
          <MiniEmpty icon={<PiggyBank />} title="Nada guardado ainda" text="Anote quanto você tem guardado e onde." action={<a className="gd-btn" data-variant="secondary" data-size="sm" href={ROUTES.economias}>Abrir Economias</a>} />
        ) : (
          <div className="ini-savings">
            <strong className="gd-num">{formatBRL(list.reduce((sum, s) => sum + s.amountCents, 0))}</strong>
            <span>{list.length === 1 ? 'em 1 lugar' : `em ${list.length} lugares`}</span>
          </div>
        )}
      </Section>
    </GlassCard>
  )
}
