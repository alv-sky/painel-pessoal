import { useId, useRef, useState, type FormEvent } from 'react'
import type { Category, FixedExpense, FixedExpenseInput, FixedExpenseUpdate, YearMonth } from '@shared/contract'
import { currentMonth } from '@shared/dates'
import { formatBRL } from '@shared/money'
import { Button, Checkbox, Field, Modal, MoneyInput, TextArea, TextInput } from '@/ui'
import { useDirty, useToast } from '@/lib'
import { CategoryField } from './CategoryField'
import { focusFirstInvalid } from './common'
import { MonthField } from './MonthField'

interface FixedFormModalProps {
  open: boolean
  /** The fixed expense being edited, or null to create. */
  fixed: FixedExpense | null
  /** Month chosen on the page: the default start month of a new one. */
  month: YearMonth
  categories: readonly Category[]
  onClose: () => void
}

interface Errors { name?: string; amount?: string; dueDay?: string; endMonth?: string }

export function FixedFormModal({ open, onClose, ...rest }: FixedFormModalProps) {
  return open ? <FixedForm onClose={onClose} {...rest} /> : null
}

function FixedForm({ fixed, month, categories, onClose }: Omit<FixedFormModalProps, 'open'>) {
  const toast = useToast()
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const submitting = useRef(false)

  const [name, setName] = useState(fixed?.name ?? '')
  const [amount, setAmount] = useState<number | null>(null)
  const [dueDay, setDueDay] = useState(fixed ? String(fixed.dueDay) : '')
  const [categoryId, setCategoryId] = useState(fixed?.categoryId == null ? '' : String(fixed.categoryId))
  const [startMonth, setStartMonth] = useState<YearMonth>(fixed?.startMonth ?? month)
  const [hasEnd, setHasEnd] = useState(fixed?.endMonth != null)
  const [endMonth, setEndMonth] = useState<YearMonth>(fixed?.endMonth ?? (fixed ? currentMonth() : month))
  const [notes, setNotes] = useState(fixed?.notes ?? '')
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const dirty = useDirty([name, amount, dueDay, categoryId, startMonth, hasEnd, endMonth, notes])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting.current) return
    const next: Errors = {}
    const day = /^\d{1,2}$/.test(dueDay.trim()) ? Number(dueDay) : NaN
    if (!name.trim()) next.name = 'Escreva o nome da despesa.'
    if (!fixed && amount === null) next.amount = 'Informe um valor maior que zero, por exemplo 1.234,56.'
    if (!(day >= 1 && day <= 31)) next.dueDay = 'Informe um dia de 1 a 31.'
    if (hasEnd && endMonth < startMonth) next.endMonth = 'O mês final não pode ser antes do mês inicial.'
    setErrors(next)
    if (Object.keys(next).length > 0) { focusFirstInvalid(formRef.current); return }

    const common = {
      name: name.trim(),
      dueDay: day,
      categoryId: categoryId === '' ? null : Number(categoryId),
      startMonth,
      endMonth: hasEnd ? endMonth : null,
      notes: notes.trim(),
    }
    submitting.current = true
    setSaving(true)
    try {
      if (fixed) {
        const update: FixedExpenseUpdate = common
        await window.api.finance.updateFixed(fixed.id, update)
      } else {
        const input: FixedExpenseInput = { ...common, amountCents: amount ?? 0 }
        await window.api.finance.createFixed(input)
      }
      toast.success('Despesa fixa salva.')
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
      title={fixed ? 'Editar despesa fixa' : 'Nova despesa fixa'}
      description="Repete todo mês, do mês inicial até o final, sem você lançar de novo."
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form={formId} variant="primary" loading={saving} data-testid="fixa-salvar">Salvar</Button>
        </>
      }
    >
      <form id={formId} ref={formRef} className="gd-stack" onSubmit={submit} noValidate>
        <Field label="Nome" required error={errors.name}>
          <TextInput value={name} maxLength={120} placeholder="Ex.: Internet do escritório" onChange={(event) => setName(event.target.value)} />
        </Field>
        <div className="gd-grid gd-cols-2" style={{ alignItems: 'start' }}>
          {fixed ? (
            <div className="gd-field">
              <span className="gd-label">Valor atual</span>
              <strong className="gd-num" style={{ fontSize: 18, minBlockSize: 42, display: 'flex', alignItems: 'center' }}>{formatBRL(fixed.currentAmountCents)}</strong>
              <p className="gd-hint">Para mudar o valor, use “Alterar valor” no cadastro.</p>
            </div>
          ) : (
            <Field label="Valor mensal" required error={errors.amount}>
              <MoneyInput value={amount} onChange={setAmount} />
            </Field>
          )}
          <Field label="Dia de vencimento" required error={errors.dueDay} hint="Em meses mais curtos, vence no último dia do mês.">
            <TextInput type="number" inputMode="numeric" min={1} max={31} step={1} value={dueDay} placeholder="1 a 31" onChange={(event) => setDueDay(event.target.value)} />
          </Field>
        </div>
        <CategoryField kind="fixa" categories={categories} value={categoryId} onChange={setCategoryId} />
        <div className="gd-grid gd-cols-2" style={{ alignItems: 'start' }}>
          <MonthField label="Mês inicial" value={startMonth} onChange={setStartMonth} />
          <div className="gd-stack" style={{ gap: 8 }}>
            <Checkbox checked={hasEnd} onChange={setHasEnd} label="Tem mês final" description="Sem mês final, continua todo mês." />
            {hasEnd ? <MonthField label="Mês final" value={endMonth} onChange={setEndMonth} error={errors.endMonth} /> : null}
          </div>
        </div>
        <Field label="Observações">
          <TextArea value={notes} rows={2} onChange={(event) => setNotes(event.target.value)} />
        </Field>
      </form>
    </Modal>
  )
}
