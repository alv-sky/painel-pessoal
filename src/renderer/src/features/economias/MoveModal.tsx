import { useId, useState, type FormEvent } from 'react'
import type { ISODate, Saving } from '@shared/contract'
import { todayISO } from '@shared/dates'
import { formatBRL } from '@shared/money'
import { Button, DateInput, Field, Modal, MoneyInput } from '@/ui'
import { useDirty, useToast } from '@/lib'

export type MoveKind = 'guardar' | 'retirar'

interface Props {
  saving: Saving | null
  kind: MoveKind
  onClose: () => void
}

/** Guardar ou retirar dinheiro: muda o valor guardado e lança em Finanças. */
export function MoveModal({ saving, ...rest }: Props) {
  return saving ? <MoveForm saving={saving} {...rest} /> : null
}

function MoveForm({ saving, kind, onClose }: Props & { saving: Saving }) {
  const toast = useToast()
  const formId = useId()
  const [amount, setAmount] = useState<number | null>(null)
  const [date, setDate] = useState<ISODate | null>(todayISO())
  const [errors, setErrors] = useState<{ amount?: string; date?: string }>({})
  const [busy, setBusy] = useState(false)
  const dirty = useDirty([amount, date])
  const deposit = kind === 'guardar'

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    const next: { amount?: string; date?: string } = {}
    if (amount === null) next.amount = 'Informe um valor maior que zero, por exemplo 1.234,56.'
    else if (!deposit && amount > saving.amountCents) next.amount = `Você tem ${formatBRL(saving.amountCents)} guardado aqui.`
    if (date === null) next.date = 'Informe uma data válida, no formato DD/MM/AAAA.'
    setErrors(next)
    if (next.amount || next.date || amount === null || date === null) return
    setBusy(true)
    try {
      const move = { amountCents: amount, date }
      if (deposit) await window.api.savings.deposit(saving.id, move)
      else await window.api.savings.withdraw(saving.id, move)
      toast.success(deposit ? 'Guardado. A despesa foi lançada em Finanças.' : 'Retirado. O lucro foi lançado em Finanças.')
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
      title={deposit ? `Guardar em ${saving.name}` : `Retirar de ${saving.name}`}
      description={deposit
        ? 'Soma ao valor guardado e lança uma despesa em Finanças (categoria Economias), que sai do saldo do mês.'
        : 'Tira do valor guardado e lança um lucro em Finanças (categoria Retirada de economias), que volta para o saldo do mês.'}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancelar</Button>
          <Button type="submit" form={formId} variant="primary" loading={busy} data-testid="economia-mover">{deposit ? 'Guardar' : 'Retirar'}</Button>
        </>
      }
    >
      <form id={formId} className="gd-stack" onSubmit={submit} noValidate>
        <p className="eco-hint">Guardado agora: <strong>{formatBRL(saving.amountCents)}</strong></p>
        <div className="gd-grid gd-cols-2">
          <Field label={deposit ? 'Valor a guardar' : 'Valor a retirar'} required error={errors.amount}>
            <MoneyInput value={amount} onChange={setAmount} />
          </Field>
          <Field label="Data" required error={errors.date}>
            <DateInput value={date} onChange={setDate} />
          </Field>
        </div>
      </form>
    </Modal>
  )
}
