/** WhatsApp number and message helpers, shared by main (validation, link) and the renderer (live feedback). */
import { formatBRL } from './money'

export type PhoneResult = { ok: true; e164: string } | { ok: false; error: string }

function validateBrazil(national: string): string | null {
  if (national.length !== 10 && national.length !== 11) return 'Número incompleto. Use DDD + número, por exemplo (11) 91234-5678.'
  if (!/^[1-9][1-9]/.test(national)) return 'DDD inválido.'
  if (national.length === 11 && national[2] !== '9') return 'Celular com 9 dígitos deve começar com 9 depois do DDD.'
  if (national.length === 10 && !/^[2-9]/.test(national.slice(2))) return 'Número inválido depois do DDD.'
  return null
}

/**
 * Normalises a number typed in any common Brazilian format to E.164 ("+5511912345678").
 * - "(11) 91234-5678", "11 91234 5678", "011 91234-5678", "5511912345678", "+55 11 91234-5678" are accepted.
 * - A number starting with "+" and another country code is accepted as typed when it has 8 to 15 digits.
 * - "" is not a number: callers decide whether empty is allowed.
 */
export function normalizeWhatsApp(input: string, defaultCountryCode = '55'): PhoneResult {
  const raw = (input ?? '').trim()
  if (raw === '') return { ok: false, error: 'Informe o número de WhatsApp.' }
  if (/[^\d\s()+.\-]/.test(raw)) return { ok: false, error: 'Use apenas números, espaços, parênteses e traços.' }
  const hasPlus = raw.startsWith('+') || raw.startsWith('00')
  let digits = raw.replace(/\D/g, '')
  if (raw.startsWith('00')) digits = digits.slice(2)

  if (hasPlus) {
    if (digits.startsWith('55')) {
      const err = validateBrazil(digits.slice(2))
      return err ? { ok: false, error: err } : { ok: true, e164: `+${digits}` }
    }
    if (digits.length < 8 || digits.length > 15 || digits.startsWith('0')) return { ok: false, error: 'Número internacional inválido.' }
    return { ok: true, e164: `+${digits}` }
  }

  if (defaultCountryCode !== '55') {
    digits = digits.replace(/^0+/, '')
    if (digits.length < 6 || digits.length + defaultCountryCode.length > 15) return { ok: false, error: 'Número inválido.' }
    return { ok: true, e164: `+${defaultCountryCode}${digits}` }
  }

  // Brazil without "+": optional trunk zero, optional 55.
  digits = digits.replace(/^0+/, '')
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) digits = digits.slice(2)
  // Only a number that looks complete without DDD (9 digits starting with 9, or a landline) is missing the DDD;
  // "(11) 1234-567" has a DDD and is one digit short.
  if ((digits.length === 9 && digits.startsWith('9')) || (digits.length === 8 && /^[2-9]/.test(digits))) {
    return { ok: false, error: 'Inclua o DDD, por exemplo (11) 91234-5678.' }
  }
  const err = validateBrazil(digits)
  return err ? { ok: false, error: err } : { ok: true, e164: `+55${digits}` }
}

/** "+5511912345678" -> "+55 (11) 91234-5678". Other countries are shown as "+<digits>". */
export function formatWhatsApp(e164: string): string {
  const d = (e164 ?? '').replace(/\D/g, '')
  if (d === '') return ''
  if (d.startsWith('55') && (d.length === 12 || d.length === 13)) {
    const ddd = d.slice(2, 4)
    const n = d.slice(4)
    return `+55 (${ddd}) ${n.slice(0, n.length - 4)}-${n.slice(-4)}`
  }
  return `+${d}`
}

/** https://wa.me/<digits>?text=<encoded message>. Throws when the number is not E.164. */
export function waLink(e164: string, message: string): string {
  const digits = (e164 ?? '').replace(/\D/g, '')
  if (!/^\+\d{8,15}$/.test(e164) || digits.length < 8) throw new Error('Número de WhatsApp inválido.')
  const text = message.trim()
  return text ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : `https://wa.me/${digits}`
}

export const TEMPLATE_KEYS = ['cliente', 'site', 'link', 'valor'] as const
export type TemplateKey = (typeof TEMPLATE_KEYS)[number]
export type TemplateValues = Record<TemplateKey, string>

/**
 * Replaces {cliente} {site} {link} {valor}. A placeholder whose value is empty is removed from the text
 * and reported in `missing`, so the caller can warn instead of sending "{valor}" to a client.
 */
export function fillTemplate(template: string, values: TemplateValues): { text: string; missing: TemplateKey[] } {
  const missing: TemplateKey[] = []
  const text = template.replace(/\{(cliente|site|link|valor)\}/g, (_m, key: TemplateKey) => {
    const v = (values[key] ?? '').trim()
    if (v === '' && !missing.includes(key)) missing.push(key)
    return v
  })
  return { text, missing }
}

/** Values for a site. `link` is empty for a local file, since the client cannot open it. */
export function templateValuesForSite(site: { name: string; clientName: string; sourceType: 'url' | 'file'; source: string; priceCents: number | null }): TemplateValues {
  return {
    cliente: site.clientName.trim(),
    site: site.name.trim(),
    link: site.sourceType === 'url' ? site.source.trim() : '',
    valor: site.priceCents != null && site.priceCents > 0 ? formatBRL(site.priceCents) : '',
  }
}
