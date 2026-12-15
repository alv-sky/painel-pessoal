/** Turns anything that was thrown into a short pt-BR message that can be shown to the user. */
export function errorMessage(error: unknown, fallback = 'Algo deu errado. Tente novamente.'): string {
  const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  // The preload already strips Electron's wrapper; this keeps the helper safe for raw ipc errors too.
  const clean = raw.replace(/^Error invoking remote method '[^']+': (?:[A-Za-z]*Error: )?/, '').trim()
  return clean || fallback
}
