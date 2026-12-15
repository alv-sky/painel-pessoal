import type { BackgroundMode } from '@shared/contract'
import { useSettings } from '@/lib/settings'
import { Tooltip } from '@/ui/Tooltip'

const OPTIONS: ReadonlyArray<{ mode: BackgroundMode; label: string }> = [
  { mode: 'preto', label: 'Fundo preto' },
  { mode: 'branco', label: 'Fundo branco' },
  { mode: 'imagem', label: 'Fundo com imagem' },
]

/** Round swatches in the top bar for a quick background switch. Imagem only appears once an image was chosen. */
export function BackgroundSwitch() {
  const { settings, update } = useSettings()
  const { mode, imageUrl } = settings.background
  const options = OPTIONS.filter((option) => option.mode !== 'imagem' || imageUrl !== null)
  return (
    <div className="gd-bg-switch" role="group" aria-label="Fundo">
      {options.map((option) => (
        <Tooltip key={option.mode} label={option.label} placement="bottom">
          <button
            type="button"
            className="gd-swatch"
            data-kind={option.mode}
            aria-label={option.label}
            aria-pressed={mode === option.mode}
            onClick={() => { void update({ background: { mode: option.mode } }) }}
          >
            <i />
          </button>
        </Tooltip>
      ))}
    </div>
  )
}
