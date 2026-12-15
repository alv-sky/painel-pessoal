import { useState } from 'react'
import { PiggyBank, Plus, SearchX } from 'lucide-react'
import type { Saving } from '@shared/contract'
import { formatBRL } from '@shared/money'
import { Button, EmptyState, GlassCard, PageHeader, Skeleton, Stat } from '@/ui'
import { useData } from '@/lib'
import { SavingFormModal } from '@/features/economias/SavingFormModal'
import { SavingRow } from '@/features/economias/SavingRow'
import { MoveModal, type MoveKind } from '@/features/economias/MoveModal'
import '@/features/economias/economias.css'

export default function Economias() {
  const savings = useData(() => window.api.savings.list(), [], ['finance'])
  const [editing, setEditing] = useState<Saving | null>(null)
  const [creating, setCreating] = useState(false)
  const [moving, setMoving] = useState<{ saving: Saving; kind: MoveKind } | null>(null)

  const list = savings.data ?? []
  const total = list.reduce((sum, s) => sum + s.amountCents, 0)

  return (
    <div className="gd-page">
      <PageHeader
        title="Economias"
        subtitle="Quanto dinheiro você tem guardado, e onde."
        actions={<Button variant="primary" icon={<Plus size={16} aria-hidden />} onClick={() => setCreating(true)} data-testid="economia-nova">Nova economia</Button>}
      />
      <GlassCard variant="accent">
        <Stat label="Total guardado" value={savings.data ? formatBRL(total) : '—'} hint={!savings.data ? 'Carregando…' : list.length === 1 ? '1 lugar' : `${list.length} lugares`} size="lg" icon={<PiggyBank size={18} aria-hidden />} />
      </GlassCard>
      <GlassCard title="Onde está guardado" padding="md">
        {savings.loading && !savings.data ? (
          <Skeleton />
        ) : !savings.data ? (
          <EmptyState
            icon={<SearchX aria-hidden />}
            title="Não foi possível carregar"
            text={savings.error ?? ''}
            action={<Button onClick={savings.reload}>Tentar de novo</Button>}
          />
        ) : list.length === 0 ? (
          <EmptyState
            icon={<PiggyBank aria-hidden />}
            title="Nenhuma economia ainda"
            text="Adicione quanto você tem guardado (poupança, reserva, caixinha...)."
            action={<Button variant="primary" onClick={() => setCreating(true)}>Adicionar economia</Button>}
          />
        ) : (
          <ul className="eco-list">
            {list.map((s) => <SavingRow key={s.id} saving={s} total={total} onEdit={() => setEditing(s)} onMove={(kind) => setMoving({ saving: s, kind })} />)}
          </ul>
        )}
      </GlassCard>
      <SavingFormModal open={creating} saving={null} onClose={() => setCreating(false)} />
      <MoveModal saving={moving?.saving ?? null} kind={moving?.kind ?? 'guardar'} onClose={() => setMoving(null)} />
      <SavingFormModal open={editing !== null} saving={editing} onClose={() => setEditing(null)} />
    </div>
  )
}
