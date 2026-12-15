import { useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * Overlays (modals, menus, tooltips, toasts) are rendered inside the shell root element, not in document.body,
 * so they inherit the theme tokens (data-theme and data-bg live on that element). The shell registers it here.
 */
let root: HTMLElement | null = null
const listeners = new Set<() => void>()

export function setPortalRoot(element: HTMLElement | null): void {
  if (root === element) return
  root = element
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Renders children into the themed shell root. */
export function Portal({ children }: { children: ReactNode }) {
  const target = useSyncExternalStore(subscribe, () => root, () => null)
  return target ? createPortal(children, target) : null
}
