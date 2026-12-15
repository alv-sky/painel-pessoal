import { useLayoutEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { MessageSquareText, RotateCcw, TriangleAlert } from 'lucide-react'
import { DEFAULT_MESSAGE_TEMPLATE } from '@shared/contract'
import { formatBRL } from '@shared/money'
import { fillTemplate, TEMPLATE_KEYS, type TemplateKey, type TemplateValues } from '@shared/phone'
import { useSettings, useToast } from '@/lib'
import { Button, Field, GlassCard, TextArea } from '@/ui'
import { CardTitle } from './CardTitle'
import { useSyncedDraft } from './useSyncedDraft'

/** Only to make the preview readable. Real messages use each site's own data. */
const EXAMPLE: TemplateValues = { cliente: 'Marina', site: 'Studio Aurora', link: 'https://studioaurora.com.br', valor: formatBRL(150000) }

const MEANING: Record<TemplateKey, string> = {
  cliente: 'nome do cliente',
  site: 'nome do site',
  link: 'endereço do site',
  valor: 'preço combinado',
}

/** Warnings about the template text, not errors: the user may still save it. */
function warningsFor(template: string): string[] {
  const warnings: string[] = []
  if (!template.includes('{link}')) warnings.push('A mensagem não tem {link}. O cliente não receberia o endereço do site.')
  const unknown = [...new Set([...template.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1] ?? '').filter((name) => !(TEMPLATE_KEYS as readonly string[]).includes(name)))]
  if (unknown.length > 0) {
    warnings.push(`Marcador desconhecido: ${unknown.map((name) => `{${name}}`).join(', ')}. Use só {cliente}, {site}, {link} e {valor}.`)
  }
  return warnings
}

export function MessageCard() {
  const { settings, update } = useSettings()
  const toast = useToast()
  // Kept as 'config.mensagem': an unsaved edit survives leaving Configurações and is here again on return.
  const [draft, setDraft, dirty] = useSyncedDraft(settings.messageTemplate, Object.is, 'config.mensagem')
  const [saving, setSaving] = useState(false)
  const area = useRef<HTMLTextAreaElement>(null)
  const cursor = useRef<number | null>(null)

  // After inserting a marker the textarea is re-rendered with the new text; only then can the cursor be placed.
  useLayoutEffect(() => {
    if (cursor.current === null || !area.current) return
    area.current.focus()
    area.current.setSelectionRange(cursor.current, cursor.current)
    cursor.current = null
  }, [draft])

  const insert = (key: TemplateKey) => {
    const token = `{${key}}`
    const el = area.current
    const start = el?.selectionStart ?? draft.length
    const end = el?.selectionEnd ?? draft.length
    cursor.current = start + token.length
    setDraft(draft.slice(0, start) + token + draft.slice(end))
  }

  const preview = useMemo(() => fillTemplate(draft, EXAMPLE).text, [draft])
  const warnings = useMemo(() => warningsFor(draft), [draft])
  const empty = draft.trim() === ''
  const isDefault = draft === DEFAULT_MESSAGE_TEMPLATE

  const save = async (event?: FormEvent) => {
    event?.preventDefault()
    if (saving || empty || !dirty) return
    setSaving(true)
    try {
      // update() already shows the error toast when saving fails.
      if (await update({ messageTemplate: draft })) toast.success('Mensagem salva.')
    } finally {
      setSaving(false)
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      void save()
    }
  }

  return (
    <GlassCard
      as="section"
      className="cfg-fill"
      title={<CardTitle icon={<MessageSquareText size={16} />}>Mensagem do WhatsApp</CardTitle>}
      subtitle="Texto que abre pronto no WhatsApp ao enviar um site para o cliente. Você ainda pode editar antes de enviar."
    >
      <form className="cfg-block" onSubmit={(event) => { void save(event) }} noValidate>
        <Field
          label="Texto da mensagem"
          error={empty ? 'A mensagem não pode ficar vazia. Escreva um texto ou use “Restaurar padrão”.' : undefined}
          hint={`${draft.length} ${draft.length === 1 ? 'caractere' : 'caracteres'}. Ctrl+Enter salva.`}
        >
          <TextArea ref={area} rows={6} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={onKeyDown} spellCheck />
        </Field>

        <div className="cfg-block" role="group" aria-label="Inserir marcador no cursor">
          <p className="cfg-sub">Inserir no cursor</p>
          <div className="cfg-actions">
            {TEMPLATE_KEYS.map((key) => (
              <Button key={key} size="sm" variant="secondary" aria-label={`Inserir {${key}}, o ${MEANING[key]}`} title={MEANING[key]} data-testid={`cfg-inserir-${key}`} onClick={() => insert(key)}>
                {`{${key}}`}
              </Button>
            ))}
          </div>
        </div>

        {warnings.map((warning) => (
          <p className="cfg-note" data-tone="warn" key={warning} data-testid="cfg-aviso-mensagem">
            <TriangleAlert aria-hidden="true" />
            <span>{warning}</span>
          </p>
        ))}

        <div className="cfg-block cfg-grow">
          <p className="cfg-sub">Prévia com dados de exemplo</p>
          <div className={empty ? 'cfg-bubble cfg-bubble-empty' : 'cfg-bubble'} data-testid="cfg-previa-mensagem">{empty ? 'Nada para mostrar ainda.' : preview}</div>
        </div>

        <div className="cfg-actions">
          <Button type="submit" variant="primary" loading={saving} disabled={!dirty || empty}>Salvar mensagem</Button>
          {dirty ? <Button variant="ghost" disabled={saving} onClick={() => setDraft(settings.messageTemplate)}>Descartar alterações</Button> : null}
          <Button className="cfg-actions-end" variant="ghost" icon={<RotateCcw aria-hidden="true" />} disabled={saving || isDefault} onClick={() => setDraft(DEFAULT_MESSAGE_TEMPLATE)}>
            Restaurar padrão
          </Button>
        </div>
      </form>
    </GlassCard>
  )
}
