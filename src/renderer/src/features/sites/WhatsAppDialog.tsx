import { useEffect, useRef, useState } from 'react'
import { MessageCircle, TriangleAlert } from 'lucide-react'
import { STATUS_MENSAGEM_ENVIADA, type Settings, type Site } from '@shared/contract'
import { fillTemplate, formatWhatsApp, templateValuesForSite } from '@shared/phone'
import { useToast } from '@/lib'
import { Button, Field, Modal, TextArea } from '@/ui'

export interface WhatsAppDialogProps {
  site: Site
  settings: Settings
  /** Saves "mensagem enviada". Resolves true when it was saved. */
  onMarkSent: (site: Site) => Promise<boolean>
  onClose: () => void
}

/**
 * Step 1: edit the message and open WhatsApp. Step 2: ask whether to mark the status. The app cannot know whether the
 * message was sent, so the status only changes on "Sim, marcar".
 */
export function WhatsAppDialog({ site, settings, onMarkSent, onClose }: WhatsAppDialogProps) {
  const toast = useToast()
  const [initial] = useState(() => fillTemplate(settings.messageTemplate, templateValuesForSite(site)))
  const [message, setMessage] = useState(initial.text)
  const [step, setStep] = useState<'compose' | 'ask'>('compose')
  const [opening, setOpening] = useState(false)
  const [marking, setMarking] = useState(false)
  const markRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (step === 'ask') markRef.current?.focus()
  }, [step])

  async function open() {
    if (opening || message.trim() === '') return
    setOpening(true)
    try {
      await window.api.sites.openWhatsApp(site.id, message)
      setStep('ask')
    } catch (err) {
      toast.error(err)
    } finally {
      setOpening(false)
    }
  }

  async function mark() {
    setMarking(true)
    const saved = await onMarkSent(site)
    setMarking(false)
    if (saved) onClose()
  }

  return (
    <Modal
      open
      size="lg"
      title="Enviar WhatsApp"
      description={`${site.clientName || site.name} · ${formatWhatsApp(site.whatsapp)}`}
      onClose={onClose}
      busy={opening || marking}
      dismissible={!opening && !marking && !(step === 'compose' && message !== initial.text)}
      footer={
        step === 'compose' ? (
          <>
            <Button onClick={onClose}>Cancelar</Button>
            <Button variant="primary" icon={<MessageCircle />} loading={opening} disabled={message.trim() === ''} onClick={() => void open()} data-testid="abrir-whatsapp">Abrir WhatsApp</Button>
          </>
        ) : (
          <>
            <Button onClick={onClose} disabled={marking}>Agora não</Button>
            <Button ref={markRef} variant="primary" loading={marking} onClick={() => void mark()} data-testid="marcar-enviada">Sim, marcar</Button>
          </>
        )
      }
    >
      {step === 'compose' ? (
        <div className="gs-form">
          {initial.missing.length > 0 ? (
            <p className="gs-notice" role="status">
              <TriangleAlert aria-hidden="true" />
              <span>Sem valor para: {initial.missing.map((key) => `{${key}}`).join(', ')}. Complete o site ou escreva esses trechos na mensagem antes de abrir.</span>
            </p>
          ) : null}
          <Field label="Mensagem" hint="Você pode editar o texto. A mensagem só é enviada quando você enviar no WhatsApp.">
            <TextArea value={message} onChange={(e) => setMessage(e.target.value)} rows={9} data-autofocus />
          </Field>
        </div>
      ) : (
        <div className="gs-ask">
          <h3>Marcar como {STATUS_MENSAGEM_ENVIADA}?</h3>
          <p>O app não envia nada e não sabe se a mensagem foi enviada. Marque só se você enviou. O status passa a contar os dias sem resposta.</p>
        </div>
      )}
    </Modal>
  )
}
