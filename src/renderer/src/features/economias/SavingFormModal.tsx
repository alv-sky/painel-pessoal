import { useId, useState, type FormEvent } from 'react'
import type { ISODate, Saving } from '@shared/contract'
import { todayISO } from '@shared/dates'
import { Button, Checkbox, DateInput, Field, Modal, MoneyInput, TextInput } from '@/ui'
import { useDirty, useToast } from '@/lib'

interface Props {
  open: boolean
  /** null = nova economia. */
  saving: Saving | null
  onClose: () => void
}

export function SavingFormModal({ open, onClose, ...rest }: Props) {
  return open ? <SavingForm onClose={onClose} {...rest} /> : null
}

function SavingForm({ saving, onClose }: Omit<Props, 'open'>) {
  const toast = useToast()
  const formId = useId()
  const [name, setName] = useState(saving?.name ?? '')
  const [amount, setAmount] = useState<number | null>(saving?.amountCents ?? null)
  const [notes, setNotes] = useState(saving?.notes ?? '')
  const [launch, setLaunch] = useState(false)
  const [date, setDate] = useState<ISODate | null>(todayISO())
  const [errors, setErrors] = useState<{ name?: string; amount?: string; date?: string }>({})
  const [busy, setBusy] = useState(false)
  const dirty = useDirty([name, amount, notes])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    const next: { name?: string; amount?: string; date?: string } = {}
    if (!name.trim()) next.name = 'Informe o nome, por exemplo Poupança.'
    if (amount === null) next.amount = saving ? 'Informe o valor guardado, por exemplo 1.234,56 (ou 0).' : 'Informe um valor maior que zero, por exemplo 1.234,56.'
    if (!saving && launch && date === null) next.date = 'Informe uma data válida, no formato DD/MM/AAAA.'
    setErrors(next)
    if (next.name || next.amount || next.date || amount === null) return
    setBusy(true)
    try {
      const input = { name: name.trim(), amountCents: amount, notes: notes.trim() }
      if (saving) await window.api.savings.update(saving.id, input)
      else await window.api.savings.create(input, launch ? date : null)
      toast.success('Economia salva.')
      onClose()
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      busy={busy}
      dismissible={!busy && !dirty}
      title={saving ? 'Editar economia' : 'Nova economia'}
      description="Quanto você tem guardado neste lugar."
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancelar</Button>
          <Button type="submit" form={formId} variant="primary" loading={busy} data-testid="economia-salvar">Salvar</Button>
        </>
      }
    >
      <form id={formId} className="gd-stack" onSubmit={submit} noValidate>
        <Field label="Nome" required error={errors.name}>
          <TextInput value={name} maxLength={60} placeholder="Ex.: Poupança, Reserva, Caixinha" onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Valor guardado" required error={errors.amount}>
          <MoneyInput value={amount} onChange={setAmount} allowZero={saving !== null} />
        </Field>
        <Field label="Observações">
          <TextInput value={notes} maxLength={500} placeholder="Opcional" onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {saving ? (
          <p className="eco-hint">Editar aqui só corrige o valor. Para guardar ou retirar dinheiro e lançar em Finanças, use os botões Guardar e Retirar.</p>
        ) : (
          <>
            <Checkbox
              checked={launch}
              onChange={setLaunch}
              label="Tirei esse dinheiro do meu saldo agora"
              description="Lança o valor como despesa em Finanças (categoria Economias). Deixe desmarcado se o dinheiro já estava guardado antes."
            />
            {launch ? (
              <Field label="Data do lançamento" required error={errors.date}>
                <DateInput value={date} onChange={setDate} />
              </Field>
            ) : null}
          </>
        )}
      </form>
    </Modal>
  )
}
