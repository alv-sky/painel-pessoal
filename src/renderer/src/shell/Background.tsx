export interface BackgroundProps {
  url: string
  /** Blur in px (0..40). */
  blur: number
  /** Darkening in percent (0..80). */
  dim: number
  onError: () => void
}

/** The user's image covering the window: object-fit cover, no distortion, blurred and darkened. No colour filter. */
export function Background({ url, blur, dim, onError }: BackgroundProps) {
  // The image grows past the window by twice the blur so the soft edges of the blur stay out of sight.
  const bleed = Math.ceil(blur * 2)
  return (
    <div className="gd-bg" aria-hidden="true">
      <img
        src={url}
        alt=""
        onError={onError}
        style={{
          inset: -bleed,
          inlineSize: `calc(100% + ${bleed * 2}px)`,
          blockSize: `calc(100% + ${bleed * 2}px)`,
          filter: blur > 0 ? `blur(${blur}px)` : undefined,
        }}
      />
      <div className="gd-bg-dim" style={{ opacity: dim / 100 }} />
    </div>
  )
}
