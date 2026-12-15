import { useState } from 'react'

/**
 * True when the values differ from those of the first render: the user changed the form. Dialogs pass it to
 * `dismissible` so a stray Escape or click on the backdrop does not throw typed work away (Cancelar and the X still close).
 */
export function useDirty(values: readonly unknown[]): boolean {
  const snapshot = JSON.stringify(values)
  const [initial] = useState(snapshot)
  return snapshot !== initial
}
