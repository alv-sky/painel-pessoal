import { useId, useRef, useState, type FormEvent } from 'react'
import type { FixedAmount, FixedExpense, YearMonth } from '@shared/contract'
import { addMonths, currentMonth, formatMonthBR } from '@shared/dates'
import { formatBRL } from '@shared/money'
import { Button, Field, Modal, MoneyInput, StatusPill } from '@/ui'
import { useDirty, useToast } from '@/lib'
import { focusFirstInvalid } from './common'
import { MonthField } from './MonthField'

interface AmountChangeModalProps {
  /** The fixed expense whose amount changes, or null while closed. */
  fixed: FixedExpense | null
  /** Default value of "a partir de". */
  month: YearMonth
  onClose: () => void
}

export function AmountChangeModal({ fixed, ...rest }: AmountChangeModalProps) {
  return fixed ? <AmountChange fixed={fixed} {...rest} /> : null
}

/** The amount in force in `month`: the last change that starts on or before it (the first one if none does). */
function amountIn(fixed: FixedExpense, month: YearMonth): number {
  let value = fixed.amounts[0]?.amountCents ?? fixed.currentAmountCents
  for (const change of fixed.amounts) if (change.fromMonth <= month) value = change.amountCents
  return value
}

/** Which months the new value covers: up to the month before the next change, if there is one. */
function validity(fromMonth: YearMonth, nextChange: FixedAmount | null): string {
  if (!nextChange) return `O novo valor vale de ${formatMonthBR(fromMonth)} em diante.`
  const lastMonth = addMonths(nextChange.fromMonth, -1)
  const span = lastMonth === fromMonth ? `só em ${formatMonthBR(fromMonth)}` : `de ${formatMonthBR(fromMonth)} até ${formatMonthBR(lastMonth)}`
  return `O novo valor vale ${span}: a mudança já marcada para ${formatMonthBR(nextChange.fromMonth)} (${formatBRL(nextChange.amountCents)}) continua valendo dali em diante.`
}

function AmountChange({ fixed, month, onClose }: { fixed: FixedExpense; month: YearMonth; onClose: () => void }) {
  const toast = useToast()
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const submitting = useRef(false)

  const initialMonth = month < fixed.startMonth ? fixed.startMonth : fixed.endMonth && month > fixed.endMonth ? fixed.endMonth : month
  const [amount, setAmount] = useState<number | null>(null)
  const [fromMonth, setFromMonth] = useState<YearMonth>(initialMonth)
  const [errors, setErrors] = useState<{ amount?: string; month?: string }>({})
  const [saving, setSaving] = useState(false)
  const dirty = useDirty([amount, fromMonth])

  const now = currentMonth()
  const effectiveNow = [...fixed.amounts].reverse().find((change) => change.fromMonth <= now) ?? fixed.amounts[0]
  const replaces = fixed.amounts.some((change) => change.fromMonth === fromMonth)
  // A later change is kept as it is (only the change of the chosen month is replaced), so the new value stops there.
  const nextChange = fixed.amounts.find((change) => change.fromMonth > fromMonth) ?? null

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting.current) return
    const next: { amount?: string; month?: string } = {}
    if (amount === null) next.amount = 'Informe um valor maior que zero, por exemplo 1.234,56.'
    if (fromMonth < fixed.startMonth) next.month = `Escolha ${formatMonthBR(fixed.startMonth)} ou depois: é quando a despesa começa.`
    else if (fixed.endMonth && fromMonth > fixed.endMonth) next.month = `A despesa termina em ${formatMonthBR(fixed.endMonth)}. Escolha esse mês ou um anterior.`
    setErrors(next)
    if (Object.keys(next).length > 0 || amount === null) { focusFirstInvalid(formRef.current); return }
    submitting.current = true
    setSaving(true)
    try {
      await window.api.finance.setFixedAmount(fixed.id, fromMonth, amount)
      toast.success('Valor alterado.')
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
      onClose={onClose}
      busy={saving}
      dismissible={!saving && !dirty}
      title="Alterar valor"
      description={fixed.name}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form={formId} variant="primary" loading={saving} data-testid="valor-salvar">Alterar valor</Button>
        </>
      }
    >
      <form id={formId} ref={formRef} className="gd-stack" onSubmit={submit} noValidate>
        <div className="gd-grid gd-cols-2" style={{ alignItems: 'start' }}>
          <Field label="Novo valor" required error={errors.amount}>
            <MoneyInput value={amount} onChange={setAmount} />
          </Field>
          <MonthField label="A partir de" value={fromMonth} onChange={setFromMonth} error={errors.month} />
        </div>
        <p className="gd-confirm-text">
          {validity(fromMonth, nextChange)} Os meses anteriores continuam com o valor que tinham
          {fromMonth > fixed.startMonth ? ` (${formatBRL(amountIn(fixed, addMonths(fromMonth, -1)))} em ${formatMonthBR(addMonths(fromMonth, -1))})` : ''}.
          {replaces ? ` Já existe um valor definido para ${formatMonthBR(fromMonth)}: ele será substituído.` : ''}
        </p>
        <section aria-label="Histórico de valores">
          <h3 className="gd-label" style={{ marginBlockEnd: 6 }}>Histórico de valores</h3>
          <ul className="fin-history">
            {fixed.amounts.map((change) => (
              <li key={change.fromMonth}>
                <span>Desde {formatMonthBR(change.fromMonth)}</span>
                <span className="gd-row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                  {change === effectiveNow ? <StatusPill tone="done" dot={false}>em vigor</StatusPill> : null}
                  <strong className="gd-num">{formatBRL(change.amountCents)}</strong>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </form>
    </Modal>
  )
}
