import type { CSSProperties } from 'react'
import { ImageOff, ImagePlus } from 'lucide-react'
import { resolveTone, type BackgroundMode, type BackgroundSettings } from '@shared/contract'

/** The preview blur is smaller than the real one: the mini window is about a fifth of the real width. */
const PREVIEW_BLUR_SCALE = 0.22

/** A tiny window with glass cards on the given background. For Imagem it follows the current image, tone, blur and dimming. */
export function BackgroundPreview({ mode, background }: { mode: BackgroundMode; background: BackgroundSettings }) {
  if (mode === 'imagem' && !background.imageUrl) {
    // imageMissing: an image was chosen but its file is gone from the data folder.
    return (
      <span className="cfg-prev cfg-prev-empty" aria-hidden="true">
        {background.imageMissing ? <ImageOff /> : <ImagePlus />}
        <span>{background.imageMissing ? 'Imagem não encontrada' : 'Nenhuma imagem escolhida'}</span>
      </span>
    )
  }

  const tone = resolveTone({ ...background, mode })
  const image: CSSProperties | undefined = mode === 'imagem'
    ? { backgroundImage: `url(${JSON.stringify(background.imageUrl)})`, filter: `blur(${background.blur * PREVIEW_BLUR_SCALE}px)` }
    : undefined

  return (
    <span className="cfg-prev" data-mode={mode} data-tone={tone} aria-hidden="true">
      {image ? <span className="cfg-prev-img" style={image} /> : null}
      {image ? <span className="cfg-prev-dim" style={{ opacity: background.dim / 100 }} /> : null}
      <span className="cfg-prev-bar" />
      <span className="cfg-prev-card"><b>Aa</b><i /><i /></span>
      <span className="cfg-prev-card"><b>12</b><i /><i /></span>
    </span>
  )
}
