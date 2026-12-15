import { useState } from 'react'
import { Check, Palette } from 'lucide-react'
import type { BackgroundMode } from '@shared/contract'
import { useSettings, useToast } from '@/lib'
import { GlassCard } from '@/ui'
import { BackgroundImagePanel } from './BackgroundImagePanel'
import { BackgroundPreview } from './BackgroundPreview'
import { CardTitle } from './CardTitle'

const CHOICES: ReadonlyArray<{ mode: BackgroundMode; label: string; hint: string }> = [
  { mode: 'preto', label: 'Preto', hint: 'Fundo preto e textos claros' },
  { mode: 'branco', label: 'Branco', hint: 'Fundo branco e textos escuros' },
  { mode: 'imagem', label: 'Imagem', hint: 'Sua foto atrás do vidro fosco' },
]

/** Background choice (Preto, Branco, Imagem) with live mini previews, plus the image controls. Everything applies at once. */
export function AppearanceCard() {
  const { settings, update, replace } = useSettings()
  const toast = useToast()
  const [choosing, setChoosing] = useState(false)
  const { background } = settings

  // The native dialog sets mode 'imagem' itself when an image is chosen; cancelling leaves everything as it was.
  const chooseImage = async () => {
    if (choosing) return
    setChoosing(true)
    try {
      const next = await window.api.settings.chooseBackgroundImage()
      if (next) {
        replace(next)
        toast.success('Imagem de fundo definida.')
      }
    } catch (err) {
      toast.error(err)
    } finally {
      setChoosing(false)
    }
  }

  const pick = (mode: BackgroundMode) => {
    if (mode === 'imagem' && background.imageUrl === null) {
      void chooseImage()
      return
    }
    if (mode !== background.mode) void update({ background: { mode } })
  }

  return (
    <GlassCard
      title={<CardTitle icon={<Palette size={16} />}>Aparência</CardTitle>}
      subtitle="Escolha o fundo do app. A mudança é na hora e fica salva."
    >
      <div className="cfg-tiles" role="group" aria-label="Fundo do app">
        {CHOICES.map((choice) => {
          const selected = background.mode === choice.mode
          const hint = choice.mode !== 'imagem' || background.imageUrl !== null
            ? choice.hint
            : background.imageMissing ? 'Imagem não encontrada. Escolha outra.' : 'Escolha uma foto do computador'
          return (
            <button
              key={choice.mode}
              type="button"
              className="cfg-tile"
              aria-pressed={selected}
              data-testid={`cfg-fundo-${choice.mode}`}
              onClick={() => pick(choice.mode)}
            >
              <BackgroundPreview mode={choice.mode} background={background} />
              <span className="cfg-tile-text">
                <span className="cfg-tile-name">
                  {choice.label}
                  <span className="cfg-tick" aria-hidden="true"><Check /></span>
                </span>
                <span className="cfg-tile-hint">{hint}</span>
              </span>
            </button>
          )
        })}
      </div>

      {background.mode === 'imagem' || background.imageUrl ? <BackgroundImagePanel choosing={choosing} onChoose={() => { void chooseImage() }} /> : null}
    </GlassCard>
  )
}
