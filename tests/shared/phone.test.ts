import { describe, expect, it } from 'vitest'
import { fillTemplate, formatWhatsApp, normalizeWhatsApp, templateValuesForSite, waLink } from '@shared/phone'
import { DEFAULT_MESSAGE_TEMPLATE } from '@shared/contract'

const ok = (input: string, cc?: string) => {
  const r = normalizeWhatsApp(input, cc)
  if (!r.ok) throw new Error(`expected ok for ${input}: ${r.error}`)
  return r.e164
}
const err = (input: string, cc?: string) => {
  const r = normalizeWhatsApp(input, cc)
  if (r.ok) throw new Error(`expected error for ${input}, got ${r.e164}`)
  return r.error
}

describe('normalizeWhatsApp', () => {
  it.each([
    '(11) 91234-5678',
    '11 91234 5678',
    '11912345678',
    '011 91234-5678',
    '5511912345678',
    '55 11 91234-5678',
    '+55 11 91234-5678',
    '+55 (11) 91234-5678',
    '0055 11 91234-5678',
    '  (11) 9.1234-5678 ',
  ])('accepts %j as a São Paulo mobile', (input) => {
    expect(ok(input)).toBe('+5511912345678')
  })

  it('accepts landlines and DDD 55', () => {
    expect(ok('(21) 3222-1234')).toBe('+552132221234')
    expect(ok('(55) 99123-4567')).toBe('+5555991234567')
    expect(ok('55 55 99123-4567')).toBe('+5555991234567')
  })

  it('accepts other countries with a plus sign', () => {
    expect(ok('+1 415 555 0100')).toBe('+14155550100')
    expect(ok('+351 912 345 678')).toBe('+351912345678')
  })

  it('uses the default country code for numbers typed without one', () => {
    expect(ok('912 345 678', '351')).toBe('+351912345678')
    expect(ok('+55 11 91234-5678', '351')).toBe('+5511912345678')
  })

  it('rejects invalid numbers with a pt-BR message', () => {
    expect(err('')).toMatch(/Informe/)
    expect(err('91234-5678')).toMatch(/DDD/)
    expect(err('(11) 81234-5678')).toMatch(/9/)
    expect(err('(10) 91234-5678')).toMatch(/DDD inválido/)
    expect(err('(11) 1234-567')).toMatch(/incompleto/)
    expect(err('abc')).toMatch(/Use apenas/)
    expect(err('+1 23')).toMatch(/internacional/)
  })
})

describe('formatWhatsApp and waLink', () => {
  it('formats numbers for display', () => {
    expect(formatWhatsApp('+5511912345678')).toBe('+55 (11) 91234-5678')
    expect(formatWhatsApp('+552132221234')).toBe('+55 (21) 3222-1234')
    expect(formatWhatsApp('+14155550100')).toBe('+14155550100')
    expect(formatWhatsApp('')).toBe('')
  })

  it('builds wa.me links with an encoded message', () => {
    expect(waLink('+5511912345678', 'Olá, tudo bem?')).toBe('https://wa.me/5511912345678?text=Ol%C3%A1%2C%20tudo%20bem%3F')
    expect(waLink('+5511912345678', 'Linha 1\nLinha 2 & R$ 10')).toBe('https://wa.me/5511912345678?text=Linha%201%0ALinha%202%20%26%20R%24%2010')
    expect(waLink('+5511912345678', '   ')).toBe('https://wa.me/5511912345678')
    expect(() => waLink('11912345678', 'oi')).toThrow()
    expect(() => waLink('+12', 'oi')).toThrow()
  })
})

describe('fillTemplate', () => {
  const values = { cliente: 'Maria', site: 'Padaria Pão Quente', link: 'https://paoquente.com.br', valor: 'R$ 1.500,00' }

  it('fills every placeholder of the default template', () => {
    const r = fillTemplate(DEFAULT_MESSAGE_TEMPLATE, values)
    expect(r.missing).toEqual([])
    expect(r.text).toContain('Olá, Maria!')
    expect(r.text).toContain('o Padaria Pão Quente.')
    expect(r.text).toContain('https://paoquente.com.br')
    expect(r.text).toContain('o valor é R$ 1.500,00.')
    expect(r.text).not.toMatch(/\{(cliente|site|link|valor)\}/)
  })

  it('removes empty placeholders and reports each once', () => {
    const r = fillTemplate('{cliente}, {valor} e {valor} {link}', { ...values, valor: '  ', link: '' })
    expect(r.text).toBe('Maria,  e  ')
    expect(r.missing).toEqual(['valor', 'link'])
  })

  it('keeps unknown braces and $ patterns as typed', () => {
    const r = fillTemplate('{nome} {site} $& $1', { ...values, site: 'A $& B' })
    expect(r.text).toBe('{nome} A $& B $& $1')
  })

  it('derives values from a site', () => {
    const base = { name: ' Padaria ', clientName: ' Maria ', sourceType: 'url' as const, source: 'https://padaria.com.br ', priceCents: 150000 }
    expect(templateValuesForSite(base)).toEqual({ cliente: 'Maria', site: 'Padaria', link: 'https://padaria.com.br', valor: 'R$ 1.500,00' })
    expect(templateValuesForSite({ ...base, sourceType: 'file', source: 'C:\\sites\\index.html', priceCents: null })).toMatchObject({ link: '', valor: '' })
  })
})
