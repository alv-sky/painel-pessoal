import { useLayoutEffect, useState, type CSSProperties } from 'react'

export type Placement = 'top' | 'bottom' | 'left' | 'right' | 'bottom-start' | 'bottom-end'

const MARGIN = 8
const GAP = 8

/**
 * Position (position: fixed) for a floating element next to an anchor. It flips to the other side when
 * there is no room and stays inside the window. The floating element is hidden until it is measured.
 */
export function useFloatingStyle(anchor: HTMLElement | null, floating: HTMLElement | null, open: boolean, placement: Placement): CSSProperties {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  useLayoutEffect(() => {
    if (!open || !anchor || !floating) { setPos(null); return }
    const update = () => {
      const a = anchor.getBoundingClientRect()
      const w = floating.offsetWidth
      const h = floating.offsetHeight
      const vw = window.innerWidth
      const vh = window.innerHeight
      let side = placement
      if (side === 'top' && a.top - h - GAP < MARGIN) side = 'bottom'
      else if ((side === 'bottom' || side === 'bottom-start' || side === 'bottom-end') && a.bottom + h + GAP > vh - MARGIN && a.top - h - GAP >= MARGIN) side = 'top'
      else if (side === 'left' && a.left - w - GAP < MARGIN) side = 'right'
      else if (side === 'right' && a.right + w + GAP > vw - MARGIN) side = 'left'

      let top: number
      let left: number
      if (side === 'top') { top = a.top - h - GAP; left = a.left + a.width / 2 - w / 2 }
      else if (side === 'left') { top = a.top + a.height / 2 - h / 2; left = a.left - w - GAP }
      else if (side === 'right') { top = a.top + a.height / 2 - h / 2; left = a.right + GAP }
      else {
        top = a.bottom + GAP
        left = placement === 'bottom-start' ? a.left : placement === 'bottom-end' ? a.right - w : a.left + a.width / 2 - w / 2
      }
      setPos({
        top: Math.max(MARGIN, Math.min(top, vh - h - MARGIN)),
        left: Math.max(MARGIN, Math.min(left, vw - w - MARGIN)),
      })
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [anchor, floating, open, placement])

  return pos ? { top: pos.top, left: pos.left } : { top: 0, left: 0, visibility: 'hidden' }
}
