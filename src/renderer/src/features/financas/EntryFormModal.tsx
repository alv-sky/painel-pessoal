import { useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { MAX_INSTALLMENTS, PAYMENT_METHOD_LABEL, type Category, type Entry, type EntryInput, type EntryKind, type ISODate, type PaymentMethod } from '@shared/contract'
import { formatDateBR, todayISO } from '@shared/dates'
import { installmentDate, splitInstallments } from '@shared/installments'
import { formatBRL } from '@shared/money'
import { Button, DateInput, Field, Modal, MoneyInput, Segmented, Select, TextArea, TextInput } from '@/ui'
import { useData, useDirty, useToast } from '@/lib'
import { CategoryField } from './CategoryField'
import { ENTRY_COPY, focusFirstInvalid } from './common'

interface EntryFormModalProps {
  open: boolean
  kind: EntryKind
  /** The entry being edited, or null to create. */
  entry: Entry | null
  categories: readonly Category[]
  onClose: () => void
}

interface Errors { description?: string; amount?: string; date?: string }

/** '' = não informado. */
type PaymentChoice = PaymentMethod | ''
const PAYMENT_OPTIONS = [
  { value: '' as const, label: 'Não informado' },
  { value: 'pix' as const, label: PAYMENT_METHOD_LABEL.pix },
  { value: 'cartao' as const, label: PAYMENT_METHOD_LABEL.cartao },
]

type InstallmentChoice = 'avista' | 'parcelado'
const INSTALLMENT_MODES = [
  { value: 'avista' as const, label: 'À vista' },
  { value: 'parcelado' as const, label: 'Parcelado' },
]
const INSTALLMENT_COUNTS = Array.from({ length: MAX_INSTALLMENTS - 1 }, (_, i) => ({ value: String(i + 2), label: `${i + 2}x` }))

/** Create/edit dialog. The body is a separate component so its state starts fresh every time the dialog opens. */
export function EntryFormModal({ open, onClose, ...rest }: EntryFormModalProps) {
  return open ? <EntryForm onClose={onClose} {...rest} /> : null
}

function EntryForm({ kind, entry, categories, onClose }: Omit<EntryFormModalProps, 'open'>) {
  const copy = ENTRY_COPY[kind]
  const toast = useToast()
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const submitting = useRef(false)

  const [description, setDescription] = useState(entry?.description ?? '')
  const [amount, setAmount] = useState<number | null>(entry?.amountCents ?? null)
  const [date, setDate] = useState<ISODate | null>(entry?.date ?? todayISO())
  const [categoryId, setCategoryId] = useState(entry?.categoryId == null ? '' : String(entry.categoryId))
  const [siteId, setSiteId] = useState(entry?.siteId == null ? '' : String(entry.siteId))
  const [notes, setNotes] = useState(entry?.notes ?? '')
  const [payment, setPayment] = useState<PaymentChoice>(entry?.paymentMethod ?? '')
  const [mode, setMode] = useState<InstallmentChoice>('avista')
  const [count, setCount] = useState('2')
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const dirty = useDirty([description, amount, date, categoryId, siteId, notes, payment, mode, count])
  /** Parcelar só ao criar uma despesa; ao editar, cada parcela é um lançamento próprio. */
  const canSplit = kind === 'despesa' && entry === null
  const installments = canSplit && mode === 'parcelado' ? Number(count) : 1

  const preview = useMemo(() => {
    if (installments < 2 || amount === null || date === null) return null
    if (amount < installments) return 'O valor total é menor que o número de parcelas.'
    const parts = splitInstallments(amount, installments)
    const last = formatDateBR(installmentDate(date, installments - 1))
    const each = parts[0] === parts[1] ? `${installments}x de ${formatBRL(parts[1]!)}` : `1x de ${formatBRL(parts[0]!)} + ${installments - 1}x de ${formatBRL(parts[1]!)}`
    return `${each}, uma por mês, de ${formatDateBR(date)} a ${last}.`
  }, [installments, amount, date])

  const sites = useData(() => window.api.sites.list(), [], ['sites'])

  const allCategories = useMemo(() => {
    if (entry?.categoryId == null || entry.categoryName === null || categories.some((c) => c.id === entry.categoryId)) return categories
    return [...categories, { id: entry.categoryId, kind, name: entry.categoryName }]
  }, [categories, entry, kind])

  const siteOptions = useMemo(() => {
    const known = sites.data ?? []
    const list = known.map((site) => ({ value: String(site.id), label: site.name }))
    if (entry?.siteId != null && entry.siteName !== null && !known.some((site) => site.id === entry.siteId)) {
      list.push({ value: String(entry.siteId), label: entry.siteName })
    }
    return [{ value: '', label: sites.loading && !sites.data ? 'Carregando sites…' : 'Nenhum site' }, ...list]
  }, [sites.data, sites.loading, entry])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting.current) return
    const next: Errors = {}
    if (!description.trim()) next.description = 'Escreva uma descrição.'
    if (amount === null) next.amount = 'Informe um valor maior que zero, por exemplo 1.234,56.'
    else if (amount < installments) next.amount = 'O valor total é menor que o número de parcelas.'
    if (date === null) next.date = 'Informe uma data válida, no formato DD/MM/AAAA.'
    setErrors(next)
    if (Object.keys(next).length > 0 || amount === null || date === null) { focusFirstInvalid(formRef.current); return }

    const input: EntryInput = {
      kind,
      description: description.trim(),
      amountCents: amount,
      date,
      categoryId: categoryId === '' ? null : Number(categoryId),
      siteId: siteId === '' ? null : Number(siteId),
      paymentMethod: kind === 'despesa' && payment !== '' ? payment : null,
      ...(installments > 1 ? { installments } : {}),
      notes: notes.trim(),
    }
    submitting.current = true
    setSaving(true)
    try {
      if (entry) await window.api.finance.updateEntry(entry.id, input)
      else await window.api.finance.createEntry(input)
      toast.success(installments > 1 ? `${installments} parcelas lançadas.` : copy.saved)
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
      title={entry ? copy.editTitle : copy.newLabel}
      description={kind === 'lucro' ? 'Dinheiro que entrou.' : 'Gasto avulso, que não se repete todo mês.'}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form={formId} variant="primary" loading={saving} data-testid="entrada-salvar">Salvar</Button>
        </>
      }
    >
      <form id={formId} ref={formRef} className="gd-stack" onSubmit={submit} noValidate>
        <Field label="Descrição" required error={errors.description}>
          <TextInput value={description} maxLength={120} placeholder={kind === 'lucro' ? 'Ex.: Site da Padaria Doce Vida' : 'Ex.: Hospedagem anual'} onChange={(event) => setDescription(event.target.value)} />
        </Field>
        <div className="gd-grid gd-cols-2">
          <Field label={installments > 1 ? 'Valor total' : 'Valor'} required error={errors.amount}>
            <MoneyInput value={amount} onChange={setAmount} />
          </Field>
          <Field label={installments > 1 ? 'Data da 1ª parcela' : 'Data'} required error={errors.date}>
            <DateInput value={date} onChange={setDate} />
          </Field>
        </div>
        <div className="gd-grid gd-cols-2" style={{ alignItems: 'start' }}>
          <CategoryField kind={kind} categories={allCategories} value={categoryId} onChange={setCategoryId} />
          <Field
            label="Site vinculado"
            hint={sites.error ? 'Não foi possível carregar os sites. Você pode salvar sem vincular.' : undefined}
          >
            <Select value={siteId} onChange={setSiteId} options={siteOptions} />
          </Field>
        </div>
        {kind === 'despesa' ? (
          <div className="gd-field">
            <span className="gd-label">Forma de pagamento</span>
            <Segmented<PaymentChoice> label="Forma de pagamento" value={payment} onChange={setPayment} options={PAYMENT_OPTIONS} />
          </div>
        ) : null}
        {canSplit ? (
          <div className="gd-field">
            <span className="gd-label">Parcelamento</span>
            <div className="gd-row" style={{ alignItems: 'center' }}>
              <Segmented<InstallmentChoice> label="Parcelamento" value={mode} onChange={setMode} options={INSTALLMENT_MODES} />
              {mode === 'parcelado' ? (
                <Select aria-label="Número de parcelas" value={count} onChange={setCount} options={INSTALLMENT_COUNTS} className="fin-parcelas" data-testid="parcelas" />
              ) : null}
            </div>
            {preview ? <span className="gd-muted" style={{ fontSize: 12 }} data-testid="parcelas-resumo">{preview}</span> : null}
          </div>
        ) : null}
        {entry?.installment ? (
          <p className="gd-muted" style={{ fontSize: 12, margin: 0 }}>
            Parcela {entry.installment.number} de {entry.installment.count}. As mudanças valem só para esta parcela.
          </p>
        ) : null}
        <Field label="Observações">
          <TextArea value={notes} rows={3} onChange={(event) => setNotes(event.target.value)} />
        </Field>
      </form>
    </Modal>
  )
}
