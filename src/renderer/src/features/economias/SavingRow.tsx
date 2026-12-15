import { useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, Pencil, Trash2 } from 'lucide-react'
import type { Saving } from '@shared/contract'
import { formatBRL } from '@shared/money'
import { Button, ConfirmDialog, IconButton, ProgressBar } from '@/ui'
import { useToast } from '@/lib'
import type { MoveKind } from './MoveModal'

export function SavingRow({ saving, total, onEdit, onMove }: { saving: Saving; total: number; onEdit: () => void; onMove: (kind: MoveKind) => void }) {
  const toast = useToast()
  const [confirming, setConfirming] = useState(false)
  const share = total > 0 ? Math.round((saving.amountCents / total) * 100) : 0
  return (
    <li className="eco-row">
      <div className="eco-main">
        <strong className="eco-name">{saving.name}</strong>
        {saving.notes ? <span className="eco-notes">{saving.notes}</span> : null}
        <ProgressBar value={share} max={100} label={`${share}% do total`} />
      </div>
      <strong className="eco-amount">{formatBRL(saving.amountCents)}</strong>
      <div className="eco-actions">
        <Button size="sm" icon={<ArrowDownToLine size={15} aria-hidden />} onClick={() => onMove('guardar')}>Guardar</Button>
        <Button size="sm" variant="ghost" icon={<ArrowUpFromLine size={15} aria-hidden />} onClick={() => onMove('retirar')} disabled={saving.amountCents === 0}>Retirar</Button>
        <IconButton label={`Editar ${saving.name}`} icon={<Pencil size={16} aria-hidden />} onClick={onEdit} />
        <IconButton label={`Apagar ${saving.name}`} icon={<Trash2 size={16} aria-hidden />} onClick={() => setConfirming(true)} />
      </div>
      <ConfirmDialog
        open={confirming}
        title="Apagar economia?"
        message={`“${saving.name}” (${formatBRL(saving.amountCents)}) será removida da lista. Isso não pode ser desfeito.`}
        confirmLabel="Apagar"
        danger
        onConfirm={async () => { await window.api.savings.remove(saving.id); toast.success('Economia apagada.') }}
        onClose={() => setConfirming(false)}
      />
    </li>
  )
}
