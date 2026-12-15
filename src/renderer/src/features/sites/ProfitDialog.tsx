import { useId, useState, type FormEvent } from 'react'
import type { Site } from '@shared/contract'
import { todayISO } from '@shared/dates'
import { useDirty, useToast } from '@/lib'
import { Button, DateInput, Field, Modal, MoneyInput, TextInput } from '@/ui'

export interface ProfitDialogProps {
  site: Site
  onClose: () => void
}

/** Offered after "proposta aceita": creates a Lucro for the site only when the user confirms. */
export function ProfitDialog({ site, onClose }: ProfitDialogProps) {
  const toast = useToast()
  const formId = useId()
  const [amount, setAmount] = useState<number | null>(site.priceCents)
  const [date, setDate] = useState<string | null>(todayISO())
  const [description, setDescription] = useState(`Site ${site.name}`)
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const dirty = useDirty([amount, date, description])

  const amountError = amount === null ? 'Informe um valor maior que zero.' : null
  const dateError = date === null ? 'Informe uma data válida (DD/MM/AAAA).' : null
  const descriptionError = description.trim() === '' ? 'Informe uma descrição.' : null

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setSubmitted(true)
    if (amount === null || date === null || descriptionError) return
    setSaving(true)
    try {
      await window.api.finance.createEntry({
        kind: 'lucro',
        description: description.trim(),
        amountCents: amount,
        date,
        categoryId: null,
        siteId: site.id,
        notes: '',
      })
      toast.success('Lucro registrado em Finanças.')
      onClose()
    } catch (err) {
      toast.error(err)
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      size="sm"
      title="Registrar o lucro?"
      description={`A proposta de ${site.name} foi aceita. Quer lançar esse valor em Finanças?`}
      onClose={onClose}
      busy={saving}
      dismissible={!saving && !dirty}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>Agora não</Button>
          <Button type="submit" form={formId} variant="primary" loading={saving} data-testid="criar-lucro">Criar lucro</Button>
        </>
      }
    >
      <form id={formId} className="gs-form" noValidate onSubmit={submit}>
        <Field label="Valor" required error={submitted ? amountError : null}>
          <MoneyInput value={amount} onChange={setAmount} data-autofocus />
        </Field>
        <Field label="Data" required error={submitted ? dateError : null}>
          <DateInput value={date} onChange={setDate} />
        </Field>
        <Field label="Descrição" required error={submitted ? descriptionError : null}>
          <TextInput value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} autoComplete="off" />
        </Field>
      </form>
    </Modal>
  )
}
