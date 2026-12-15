/** Lowercase without accents, used for accent and case insensitive matching ("Manutenção" -> "manutencao"). */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase()
}

/** LIKE pattern for "contains", with the query folded and %, _ and \ escaped. Use with ESCAPE '\'. */
export function likeContains(query: string): string {
  return `%${fold(query).replace(/[\\%_]/g, (c) => `\\${c}`)}%`
}

/** Trims and collapses inner whitespace of a one-line name. */
export function cleanName(s: string): string {
  return s.normalize('NFC').replace(/\s+/g, ' ').trim()
}

/** Key for case insensitive uniqueness ("Sites" and "SITES" are the same name). */
export function nameKey(s: string): string {
  return cleanName(s).toLocaleLowerCase('pt-BR')
}

/** Multi-line free text: normalised line endings, trimmed. */
export function cleanNotes(s: string): string {
  return s.replace(/\r\n?/g, '\n').trim()
}

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true })
export const compareText = (a: string, b: string): number => collator.compare(a, b)
