import { useState } from 'react'
import { ImagePlus, ImageOff, Trash2 } from 'lucide-react'
import type { Tone } from '@shared/contract'
import { useSettings, useToast } from '@/lib'
import { Button, ConfirmDialog, Segmented, Slider, type SegmentedOption } from '@/ui'

type ToneChoice = 'auto' | Tone

const TONE_OPTIONS: ReadonlyArray<SegmentedOption<ToneChoice>> = [
  { value: 'auto', label: 'Automático' },
  { value: 'claro', label: 'Tema claro' },
  { value: 'escuro', label: 'Tema escuro' },
]

/** Image file, tone, blur and darkening. Sliders and tone act live through useSettings().update. */
export function BackgroundImagePanel({ choosing, onChoose }: { choosing: boolean; onChoose: () => void }) {
  const { settings, update, replace } = useSettings()
  const toast = useToast()
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [broken, setBroken] = useState<string | null>(null)

  const { imageUrl, tone, imageTone, blur, dim, mode } = settings.background
  const active = mode === 'imagem' && imageUrl !== null
  const showBroken = imageUrl !== null && broken === imageUrl

  const remove = async () => {
    const next = await window.api.settings.removeBackgroundImage()
    replace(next)
    toast.info('Imagem removida. O fundo voltou para preto.')
  }

  const toneHint = tone === 'auto'
    ? `Automático escolheu o tema ${imageTone}, porque a imagem é ${imageTone === 'claro' ? 'clara' : 'escura'}.`
    : `Tema ${tone} escolhido por você, sem olhar o brilho da imagem.`

  return (
    <div className="cfg-image">
      <div className="cfg-block">
        <p className="cfg-sub">Imagem de fundo</p>
        {imageUrl && !showBroken ? (
          <img className="cfg-thumb" src={imageUrl} alt="Imagem de fundo atual" onError={() => setBroken(imageUrl)} />
        ) : (
          <div className="cfg-thumb-empty">
            {showBroken ? <ImageOff aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
            <span>{showBroken ? 'Não foi possível abrir a imagem. Escolha outra.' : 'Nenhuma imagem escolhida ainda. Aceita JPG, PNG ou WebP.'}</span>
          </div>
        )}
        <div className="cfg-actions">
          <Button data-testid="cfg-escolher-imagem" variant="secondary" size="sm" icon={<ImagePlus aria-hidden="true" />} loading={choosing} onClick={onChoose}>
            {imageUrl ? 'Trocar imagem' : 'Escolher imagem'}
          </Button>
          {imageUrl ? (
            <Button data-testid="cfg-remover-imagem" variant="ghost" size="sm" icon={<Trash2 aria-hidden="true" />} onClick={() => setConfirmRemove(true)}>
              Remover imagem
            </Button>
          ) : null}
        </div>
      </div>

      <div className="cfg-block">
        <div className="cfg-block" role="group" aria-labelledby="cfg-tone-label">
          <p className="cfg-sub" id="cfg-tone-label">Tema dos textos e do vidro</p>
          <Segmented
            label="Tema sobre a imagem"
            size="sm"
            value={tone}
            options={TONE_OPTIONS.map((option) => ({ ...option, disabled: !active }))}
            onChange={(value) => { void update({ background: { tone: value } }) }}
          />
          <p className="gd-muted" style={{ fontSize: 11.5 }} data-testid="cfg-tone-hint">{imageUrl ? toneHint : 'Escolha uma imagem para ajustar o tema.'}</p>
        </div>
        <Slider label="Desfoque" min={0} max={40} step={1} value={blur} disabled={!active} format={(v) => `${v} px`} onChange={(value) => { void update({ background: { blur: value } }) }} />
        <Slider label="Escurecimento" min={0} max={80} step={1} value={dim} disabled={!active} format={(v) => `${v}%`} onChange={(value) => { void update({ background: { dim: value } }) }} />
        {!active && imageUrl ? <p className="gd-muted" style={{ fontSize: 11.5 }}>Os ajustes valem quando o fundo é Imagem.</p> : null}
      </div>

      <ConfirmDialog
        open={confirmRemove}
        danger
        title="Remover a imagem de fundo?"
        message="A imagem será apagada da pasta do app neste computador e o fundo volta para preto. Você pode escolher outra imagem quando quiser."
        confirmLabel="Remover imagem"
        onConfirm={remove}
        onClose={() => setConfirmRemove(false)}
      />
    </div>
  )
}
