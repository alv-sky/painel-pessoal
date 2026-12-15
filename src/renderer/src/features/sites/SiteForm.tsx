import { useId, useRef, useState, type FormEvent } from 'react'
import { CircleAlert, FolderOpen } from 'lucide-react'
import { PROGRESS_LABEL, type Site, type SiteInput, type SiteProgress } from '@shared/contract'
import { formatWhatsApp, normalizeWhatsApp } from '@shared/phone'
import { useDirty, useSettings, useToast } from '@/lib'
import { Button, DateInput, Field, Modal, MoneyInput, Segmented, TextArea, TextInput } from '@/ui'
import { normalizeUrl } from './helpers'

export interface SiteFormDialogProps {
  /** null creates a new site. */
  site: Site | null
  onClose: () => void
}

const PROGRESS_OPTIONS = (['em_desenvolvimento', 'concluido'] as const).map((value) => ({ value, label: PROGRESS_LABEL[value] }))
const SOURCE_OPTIONS = [
  { value: 'url', label: 'Endereço (URL)' },
  { value: 'file', label: 'Arquivo HTML' },
] as const

/** Create and edit dialog. Mounted only while open, so every opening starts from the site's current values. */
export function SiteFormDialog({ site, onClose }: SiteFormDialogProps) {
  const { settings } = useSettings()
  const toast = useToast()
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)

  const [name, setName] = useState(site?.name ?? '')
  const [sourceType, setSourceType] = useState<'url' | 'file'>(site?.sourceType ?? 'url')
  const [urlText, setUrlText] = useState(site?.sourceType === 'url' ? site.source : '')
  const [filePath, setFilePath] = useState(site?.sourceType === 'file' ? site.source : '')
  const [urlTouched, setUrlTouched] = useState(false)
  const [clientName, setClientName] = useState(site?.clientName ?? '')
  const [projectFolder, setProjectFolder] = useState(site?.projectFolder ?? '')
  const [whatsapp, setWhatsapp] = useState(site?.whatsapp ?? '')
  const [price, setPrice] = useState<number | null>(site?.priceCents ?? null)
  const [delivery, setDelivery] = useState(site?.deliveryDate ?? null)
  // MoneyInput and DateInput report null both for "empty" and for text that is not valid, so whether the field has
  // text is tracked to tell them apart: invalid text must block saving, never become "no price" or "no date".
  const [priceTyped, setPriceTyped] = useState(site?.priceCents != null)
  const [deliveryTyped, setDeliveryTyped] = useState(site?.deliveryDate != null)
  const [progress, setProgress] = useState<SiteProgress>(site?.progress ?? 'em_desenvolvimento')
  const [notes, setNotes] = useState(site?.notes ?? '')
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [picking, setPicking] = useState(false)

  const nameError = name.trim() === '' ? 'Informe o nome do site.' : null
  const url = normalizeUrl(urlText)
  const urlError = sourceType === 'url' && !url.ok && (submitted || urlTouched) ? url.error : null
  const phone = whatsapp.trim() === '' ? null : normalizeWhatsApp(whatsapp, settings.defaultCountryCode)
  const phoneError = phone && !phone.ok ? phone.error : null
  const phoneEcho = phone?.ok ? `Será salvo como ${formatWhatsApp(phone.e164)}` : null
  const urlEcho = sourceType === 'url' && url.ok && url.source !== '' && url.source !== urlText.trim() ? `Será salvo como ${url.source}` : null
  const dirty = useDirty([name, sourceType, urlText, filePath, projectFolder, clientName, whatsapp, price, delivery, progress, notes, priceTyped && price === null, deliveryTyped && delivery === null])
  const priceError = priceTyped && price === null ? 'Valor inválido. Use um valor maior que zero, como 2.400,00, ou deixe vazio.' : null
  const deliveryError = deliveryTyped && delivery === null ? 'Data inválida. Use DD/MM/AAAA, como 20/12/2026, ou deixe vazio.' : null

  async function pickFile() {
    setPicking(true)
    try {
      const picked = await window.api.sites.pickHtmlFile()
      if (picked) setFilePath(picked)
    } catch (err) {
      toast.error(err)
    } finally {
      setPicking(false)
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setSubmitted(true)
    if (nameError || phoneError || priceError || deliveryError || (sourceType === 'url' && !url.ok)) {
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    const input: SiteInput = {
      name: name.trim(),
      sourceType,
      source: sourceType === 'url' ? (url.ok ? url.source : '') : filePath,
      projectFolder: projectFolder.trim(),
      clientName: clientName.trim(),
      whatsapp: whatsapp.trim(),
      priceCents: price,
      deliveryDate: delivery,
      notes: notes.trim(),
      progress,
    }
    setSaving(true)
    try {
      if (site) await window.api.sites.update(site.id, input)
      else await window.api.sites.create(input)
      toast.success(site ? 'Site atualizado.' : 'Site criado.')
      onClose()
    } catch (err) {
      toast.error(err)
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      size="lg"
      title={site ? 'Editar site' : 'Novo site'}
      description={site ? site.name : 'Cadastre o site de um cliente. A prévia é capturada sozinha quando há um endereço.'}
      onClose={onClose}
      busy={saving}
      dismissible={!saving && !dirty}
      footer={
        <>
          <Button onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" form={formId} variant="primary" loading={saving} data-testid="site-form-salvar">{site ? 'Salvar alterações' : 'Criar site'}</Button>
        </>
      }
    >
      <form id={formId} ref={formRef} className="gs-form" noValidate onSubmit={submit}>
        <Field label="Nome do site" required error={submitted ? nameError : null}>
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Studio Aurora" maxLength={120} autoComplete="off" data-autofocus />
        </Field>

        <div className="gd-field">
          <div className="gs-label-row">
            <span className="gd-label">Endereço do site</span>
            <Segmented size="sm" label="Tipo de endereço" value={sourceType} onChange={setSourceType} options={SOURCE_OPTIONS} />
          </div>
          {sourceType === 'url' ? (
            <>
              <TextInput
                aria-label="Endereço do site (URL)"
                value={urlText}
                onChange={(e) => setUrlText(e.target.value)}
                onBlur={() => setUrlTouched(true)}
                invalid={urlError !== null}
                placeholder="Ex.: meusite.com.br"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
              />
              {urlError ? <p className="gd-error" role="alert"><CircleAlert aria-hidden="true" />{urlError}</p> : null}
              {!urlError ? <p className="gd-hint">{urlEcho ?? 'Sem http? Usamos https:// automaticamente. Pode ficar vazio por enquanto.'}</p> : null}
            </>
          ) : (
            <>
              <div className="gs-file">
                <span data-empty={filePath === '' ? '' : undefined} title={filePath || undefined}>{filePath || 'Nenhum arquivo escolhido'}</span>
                <Button size="sm" icon={<FolderOpen />} loading={picking} onClick={() => void pickFile()}>Escolher arquivo</Button>
              </div>
              <p className="gd-hint">Um arquivo .html do seu computador. Nas mensagens de WhatsApp o link fica vazio, porque o cliente não consegue abrir um arquivo local.</p>
            </>
          )}
        </div>

        <Field label="Pasta do projeto" hint="Opcional. Nome da pasta em %USERPROFILE%\sites\projetos, por exemplo padaria-estrela. Ao excluir o site, essa pasta vai para a Lixeira.">
          <TextInput value={projectFolder} onChange={(e) => setProjectFolder(e.target.value)} placeholder="padaria-estrela" maxLength={120} autoComplete="off" />
        </Field>

        <div className="gs-form-2">
          <Field label="Cliente">
            <TextInput value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Nome do cliente" maxLength={120} autoComplete="off" />
          </Field>
          <Field label="WhatsApp do cliente" error={phoneError} hint={phoneError ? undefined : (phoneEcho ?? 'Opcional. Com DDD, por exemplo (11) 91234-5678.')}>
            <TextInput value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="(11) 91234-5678" inputMode="tel" autoComplete="off" />
          </Field>
        </div>

        <div className="gs-form-2">
          <Field label="Valor" hint={submitted && priceError ? undefined : 'Opcional.'} error={submitted ? priceError : null}>
            <MoneyInput value={price} onChange={setPrice} onInput={(e) => setPriceTyped(e.currentTarget.value.trim() !== '')} />
          </Field>
          <Field label="Data de entrega" hint={submitted && deliveryError ? undefined : 'Opcional.'} error={submitted ? deliveryError : null}>
            <DateInput value={delivery} onChange={setDelivery} onInput={(e) => setDeliveryTyped(/\d/.test(e.currentTarget.value))} />
          </Field>
        </div>

        <div className="gd-field">
          <span className="gd-label">Andamento</span>
          <div>
            <Segmented label="Andamento" value={progress} onChange={setProgress} options={PROGRESS_OPTIONS} />
          </div>
        </div>

        <Field label="Observações">
          <TextArea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Combinados, referências, pendências…" />
        </Field>
      </form>
    </Modal>
  )
}
