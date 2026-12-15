import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

/** Open overlays, innermost last: only the innermost one reacts to Escape and Tab. */
const stack: symbol[] = []

function focusables(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0)
}

/** Lets a popup (menu, search results) own the Escape key while it is open, so it does not close the modal under it. */
export function useEscapeLayer(active: boolean, onEscape: () => void): void {
  const ref = useRef(onEscape)
  ref.current = onEscape
  useEffect(() => {
    if (!active) return
    const token = Symbol('layer')
    stack.push(token)
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || stack[stack.length - 1] !== token) return
      event.stopPropagation()
      event.preventDefault()
      ref.current()
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      stack.splice(stack.indexOf(token), 1)
    }
  }, [active])
}

/**
 * Behaviour shared by Modal, ConfirmDialog and Drawer: focus moves into the overlay (first field of the body, or the
 * element marked data-autofocus), Tab stays inside, Escape closes, and focus returns to what was focused before.
 */
export function useOverlay(container: RefObject<HTMLElement | null>, onClose: () => void, closeOnEscape = true): void {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const escapeRef = useRef(closeOnEscape)
  escapeRef.current = closeOnEscape

  useEffect(() => {
    const element = container.current
    if (!element) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const token = Symbol('overlay')
    stack.push(token)

    const body = element.querySelector<HTMLElement>('[data-overlay-body]')
    const first = element.querySelector<HTMLElement>('[data-autofocus]') ?? (body ? focusables(body)[0] : undefined) ?? focusables(element)[0]
    ;(first ?? element).focus()

    const onKey = (event: KeyboardEvent) => {
      if (stack[stack.length - 1] !== token) return
      if (event.key === 'Escape') {
        if (!escapeRef.current) return
        event.stopPropagation()
        event.preventDefault()
        closeRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusables(element)
      if (items.length === 0) { event.preventDefault(); element.focus(); return }
      const firstItem = items[0]!
      const lastItem = items[items.length - 1]!
      const active = document.activeElement
      if (event.shiftKey && (active === firstItem || active === element)) { event.preventDefault(); lastItem.focus() }
      else if (!event.shiftKey && active === lastItem) { event.preventDefault(); firstItem.focus() }
      else if (!element.contains(active)) { event.preventDefault(); firstItem.focus() }
    }
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      stack.splice(stack.indexOf(token), 1)
      if (previous?.isConnected) previous.focus()
    }
  }, [container])
}
