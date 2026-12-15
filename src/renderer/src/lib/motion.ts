import { useSyncExternalStore } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

function subscribe(callback: () => void): () => void {
  const media = window.matchMedia(QUERY)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

/** True when the user asked the system for reduced motion. Skip GSAP animations when it is. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false)
}

/**
 * Whether to play an animation right now: not when the user asked for reduced motion, and not in a window that has no
 * focus (nobody is looking, and a throttled window would show pages half faded).
 */
export function canAnimate(reducedMotion: boolean): boolean {
  return !reducedMotion && document.hasFocus()
}
