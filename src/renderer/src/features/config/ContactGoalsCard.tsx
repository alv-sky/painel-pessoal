import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Target, X } from 'lucide-react'
import { STATUS_MENSAGEM_ENVIADA } from '@shared/contract'
import { useSettings, useToast } from '@/lib'
import { Button, Field, GlassCard, IconButton, MoneyInput, TextInput } from '@/ui'
import { CardTitle } from './CardTitle'
import { useSyncedDraft } from './useSyncedDraft'

interface Draft {
  /** Typed text, so a half-typed number is not rewritten under the user's fingers. */
  days: string
  goal: number | null
  country: string
}

const sameDraft = (a: Draft, b: Draft) => a.days === b.days && a.goal === b.goal && a.country === b.country

export function ContactGoalsCard() {
  const { settings, update } = useSettings()
  const toast = useToast()
  const saved = useMemo<Draft>(
    () => ({ days: String(settings.followUpDays), goal: settings.monthlyGoalCents, country: settings.defaultCountryCode }),
    [settings.followUpDays, settings.monthlyGoalCents, settings.defaultCountryCode],
  )
  // Kept as 'config.contato': unsaved edits survive leaving Configurações and are here again on return.
  const [draft, setDraft, dirty] = useSyncedDraft(saved, sameDraft, 'config.contato')
  // MoneyInput reports null for both "empty" and "not a number", so whether text was typed is tracked to tell them apart.
  const [goalTyped, setGoalTyped] = useState(draft.goal !== null)
  const lastSavedGoal = useRef(saved.goal)
  useEffect(() => {
    if (lastSavedGoal.current === saved.goal) return
    lastSavedGoal.current = saved.goal
    setGoalTyped(saved.goal !== null)
  }, [saved.goal])
  const [moneyKey, setMoneyKey] = useState(0)
  const [saving, setSaving] = useState(false)

  const days = Number(draft.days)
  const daysError = /^\d+$/.test(draft.days) && days >= 1 && days <= 60 ? undefined : 'Informe um número inteiro de 1 a 60.'
  const goalError = goalTyped && draft.goal === null ? 'Informe um valor maior que zero, como 5.000,00.' : undefined
  const countryError = /^[1-9]\d{0,2}$/.test(draft.country) ? undefined : 'Use de 1 a 3 números, sem zero na frente. No Brasil é 55.'
  const invalid = Boolean(daysError || goalError || countryError)

  const clearGoal = () => {
    setDraft((current) => ({ ...current, goal: null }))
    setGoalTyped(false)
    setMoneyKey((key) => key + 1)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving || invalid || !dirty) return
    setSaving(true)
    try {
      // update() already shows the error toast when saving fails.
      if (await update({ followUpDays: days, monthlyGoalCents: draft.goal, defaultCountryCode: draft.country })) toast.success('Contato e metas salvos.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <GlassCard
      as="section"
      title={<CardTitle icon={<Target size={16} />}>Contato e metas</CardTitle>}
      subtitle="Quando lembrar de um cliente, sua meta do mês e o código dos números de telefone."
    >
      <form className="cfg-block" onSubmit={(event) => { void submit(event) }} noValidate>
        <Field
          label="Lembrar de quem não respondeu após"
          error={daysError}
          hint={`Um site com “${STATUS_MENSAGEM_ENVIADA}” aparece em Retomar contato, na tela Início, quando fica mais do que esse número de dias sem outra mudança de status.`}
        >
          <TextInput
            inputMode="numeric"
            autoComplete="off"
            maxLength={2}
            suffix="dias"
            value={draft.days}
            onChange={(event) => setDraft((current) => ({ ...current, days: event.target.value.replace(/\D/g, '') }))}
          />
        </Field>

        <Field label="Meta de lucro por mês" error={goalError} hint="Opcional. Aparece como barra de progresso na tela Início.">
          <MoneyInput
            key={moneyKey}
            value={draft.goal}
            onInput={(event) => setGoalTyped(event.currentTarget.value.trim() !== '')}
            onChange={(goal) => setDraft((current) => ({ ...current, goal }))}
            suffix={goalTyped || draft.goal !== null
              ? <IconButton label="Remover meta" icon={<X aria-hidden="true" />} size="sm" variant="ghost" data-testid="cfg-limpar-meta" onClick={clearGoal} />
              : null}
          />
        </Field>

        <Field label="Código do país padrão" error={countryError} hint="Usado em números digitados sem código, como (11) 91234-5678.">
          <TextInput
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            prefix="+"
            value={draft.country}
            onChange={(event) => setDraft((current) => ({ ...current, country: event.target.value.replace(/\D/g, '') }))}
          />
        </Field>

        <div className="cfg-actions">
          <Button type="submit" variant="primary" loading={saving} disabled={!dirty || invalid}>Salvar</Button>
          {dirty ? <Button variant="ghost" disabled={saving} onClick={() => { setDraft(saved); setGoalTyped(saved.goal !== null); setMoneyKey((key) => key + 1) }}>Descartar alterações</Button> : null}
        </div>
      </form>
    </GlassCard>
  )
}
