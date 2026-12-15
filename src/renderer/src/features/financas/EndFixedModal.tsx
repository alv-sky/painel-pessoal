import { useId, useRef, useState, type FormEvent } from 'react'
import type { FixedExpense, FixedExpenseUpdate, YearMonth } from '@shared/contract'
import { addMonths, formatMonthBR } from '@shared/dates'
import { Button, Modal } from '@/ui'
import { useToast } from '@/lib'
import { MonthField } from './MonthField'

interface EndFixedModalProps {
  /** The fixed expense to end, or null while closed. */
  fixed: FixedExpense | null
  /** Default last month: the month chosen on the page. */
  month: YearMonth
  onClose: () => void
}

export function EndFixedModal({ fixed, ...rest }: EndFixedModalProps) {
  return fixed ? <EndFixed fixed={fixed} {...rest} /> : null
}

function EndFixed({ fixed, month, onClose }: { fixed: FixedExpense; month: YearMonth; onClose: () => void }) {
  const toast = useToast()
  const formId = useId()
  const submitting = useRef(false)
  // Already ended: keep its last month as the default, so confirming does not bring back the months after it.
  const initial = fixed.endMonth !== null && fixed.endMonth < month ? fixed.endMonth : month
  const [lastMonth, setLastMonth] = useState<YearMonth>(initial < fixed.startMonth ? fixed.startMonth : initial)
  const [error, setError] = useState<string | undefined>()
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting.current) return
    if (lastMonth < fixed.startMonth) { setError(`A despesa começa em ${formatMonthBR(fixed.startMonth)}. Escolha esse mês ou um depois.`); return }
    setError(undefined)
    submitting.current = true
    setSaving(true)
    try {
      const update: FixedExpenseUpdate = {
        name: fixed.name,
        dueDay: fixed.dueDay,
        categoryId: fixed.categoryId,
        startMonth: fixed.startMonth,
        endMonth: lastMonth,
        notes: fixed.notes,
      }
      await window.api.finance.updateFixed(fixed.id, update)
      toast.success(`“${fixed.name}” encerrada em ${formatMonthBR(lastMonth)}.`)
      onClose()
    } catch (err) {
      toast.error(err)
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      size="sm"
      onClose={onClose}
      busy={saving}
      dismissible={!saving}
      title="Encerrar despesa fixa"
      description={fixed.name}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form={formId} variant="primary" loading={saving} data-testid="encerrar-confirmar">Encerrar</Button>
        </>
      }
    >
      <form id={formId} className="gd-stack" onSubmit={submit} noValidate>
        <MonthField label="Último mês" value={lastMonth} onChange={setLastMonth} error={error} />
        <p className="gd-confirm-text">
          A despesa conta até {formatMonthBR(lastMonth)} e deixa de aparecer a partir de {formatMonthBR(addMonths(lastMonth, 1))}.
          Os meses até lá, pagos ou não, ficam como estão.
        </p>
      </form>
    </Modal>
  )
}
