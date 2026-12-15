import { useEffect, useState } from 'react'
import { ExternalLink, Image as ImageIcon, RefreshCw, TriangleAlert, Trash2, Upload } from 'lucide-react'
import type { Site } from '@shared/contract'
import { Button, IconButton, Menu, Spinner } from '@/ui'

export interface PreviewBoxProps {
  site: Site
  /** A capture started from this window is running. */
  capturing: boolean
  onOpen: () => void
  onCapture: () => void
  onUpload: () => void
  onRemove: () => void
  /** Larger variant used in the detail view. */
  large?: boolean
}

const BROKEN_IMAGE = 'Não foi possível carregar a imagem da prévia.'
const CAPTURE_FAILED = 'Não foi possível capturar a prévia.'

/**
 * The 16:10 preview of a site in its four states: none, capturing, ok and failed. The image the site already has
 * stays visible while a new capture runs and after one fails (the failure is then a note over it).
 */
export function PreviewBox({ site, capturing, onOpen, onCapture, onUpload, onRemove, large }: PreviewBoxProps) {
  const [broken, setBroken] = useState(false)
  useEffect(() => setBroken(false), [site.previewUrl])

  const hasSource = site.source.trim() !== ''
  const image = site.previewUrl !== null && !broken ? site.previewUrl : null
  const state = capturing || site.previewState === 'capturing' ? 'capturing'
    : image === null ? (site.previewState === 'none' ? 'none' : 'failed')
    : site.previewState === 'failed' ? 'failed' : 'ok'
  const failedText = broken ? BROKEN_IMAGE : (site.previewError ?? CAPTURE_FAILED)

  return (
    <div className="gs-preview" data-state={state} data-large={large || undefined}>
      {image ? (
        <button type="button" className="gs-preview-open" onClick={onOpen} disabled={!hasSource} aria-label={`Abrir ${site.name} no navegador`}>
          <img className="gs-preview-img" src={image} alt="" loading="lazy" decoding="async" draggable={false} onError={() => setBroken(true)} />
          {hasSource ? <span className="gs-open-hint"><ExternalLink aria-hidden="true" />Abrir site</span> : null}
        </button>
      ) : null}

      {state === 'ok' || state === 'failed' ? (
        <div className="gs-preview-menu">
          <Menu
            label={`Ações da prévia de ${site.name}`}
            placement="bottom-end"
            // An image icon, not "⋯": the card already has a "Mais ações" menu and the two must not look alike.
            trigger={(props) => <IconButton label={`Ações da prévia de ${site.name}`} icon={<ImageIcon aria-hidden="true" />} size="sm" variant="ghost" {...props} />}
            items={[
              { label: 'Atualizar prévia', icon: <RefreshCw />, onSelect: onCapture, disabled: !hasSource },
              { label: 'Enviar imagem', icon: <Upload />, onSelect: onUpload },
              'separator',
              { label: 'Remover prévia', icon: <Trash2 />, onSelect: onRemove, danger: true },
            ]}
          />
        </div>
      ) : null}

      {state === 'failed' && image ? (
        <p className="gs-preview-note" role="alert" title={failedText}><TriangleAlert aria-hidden="true" /><span>Prévia não atualizada. {failedText}</span></p>
      ) : null}

      {state === 'capturing' ? (
        <div className="gs-capturing" role="status" data-over-image={image ? '' : undefined}>
          {image ? null : <span className="gd-skeleton" aria-hidden="true" />}
          <span className="gs-capturing-label"><Spinner />Capturando prévia</span>
        </div>
      ) : null}

      {state === 'none' ? (
        <div className="gs-ph" data-state="none">
          <ImageIcon aria-hidden="true" />
          <strong>Sem prévia</strong>
          {large || !hasSource ? <p>{hasSource ? 'Capture uma imagem do site ou envie a sua.' : 'Adicione o endereço do site para capturar a prévia, ou envie uma imagem.'}</p> : null}
          <div className="gs-ph-actions">
            <Button size="sm" disabled={!hasSource} onClick={onCapture}>Atualizar prévia</Button>
            <Button size="sm" onClick={onUpload}>Enviar imagem</Button>
          </div>
        </div>
      ) : null}

      {state === 'failed' && !image ? (
        <div className="gs-ph" data-state="failed" role="alert">
          <TriangleAlert aria-hidden="true" />
          <strong>Prévia indisponível</strong>
          <p>{failedText}</p>
          <div className="gs-ph-actions">
            <Button size="sm" disabled={!hasSource} onClick={onCapture}>Tentar de novo</Button>
            <Button size="sm" onClick={onUpload}>Enviar imagem</Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
