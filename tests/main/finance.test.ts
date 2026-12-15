import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createCategory, listCategories, removeCategory, renameCategory } from '../../src/main/categories/categories'
import { DEFAULT_CATEGORIES } from '../../src/main/categories/defaults'
import { createEntry, deleteEntry, deleteInstallments, getEntry, listEntries, updateEntry } from '../../src/main/finance/entries'
import {
  createFixed, deleteFixed, fixedOccurrences, getFixed, listFixed, setFixedAmount, setFixedPaid, updateFixed, upcomingFixed,
} from '../../src/main/finance/fixed'
import { effectiveAmount, isActiveIn } from '../../src/main/finance/fixedRules'
import { summary } from '../../src/main/finance/summary'
import { createSite, removeSite } from '../../src/main/sites/sites'
import { entry, fixedInput, makeStore, siteInput } from './helpers'

let t: ReturnType<typeof makeStore>
beforeEach(() => { t = makeStore() })
afterEach(() => t.cleanup())

const catId = (kind: 'lucro' | 'despesa' | 'fixa', name: string) => listCategories(t.core.db, kind).find((c) => c.name === name)!.id

describe('categories', () => {
  it('seeds the default categories once, with "Outros" last', () => {
    for (const kind of ['lucro', 'despesa', 'fixa'] as const) {
      const names = listCategories(t.core.db, kind).map((c) => c.name)
      expect(new Set(names)).toEqual(new Set(DEFAULT_CATEGORIES[kind]))
      expect(names.at(-1)).toBe('Outros')
    }
    expect(listCategories(t.core.db)).toHaveLength(11)
  })

  it('keeps names unique per kind, case insensitive', () => {
    expect(() => createCategory(t.core.db, 'lucro', 'sites')).toThrow('Já existe uma categoria com esse nome.')
    expect(() => createCategory(t.core.db, 'lucro', '  SITES ')).toThrow('Já existe')
    expect(() => createCategory(t.core.db, 'despesa', 'MANUTENÇÃO ')).not.toThrow()
    expect(() => createCategory(t.core.db, 'despesa', 'manutenção')).toThrow('Já existe')
    const c = createCategory(t.core.db, 'lucro', '  Consultoria   web ')
    expect(c.name).toBe('Consultoria web')
    expect(() => renameCategory(t.core.db, c.id, 'Outros')).toThrow('Já existe')
    expect(renameCategory(t.core.db, c.id, 'consultoria WEB').name).toBe('consultoria WEB')
  })

  it('removing a category keeps entries and fixed expenses, without category', () => {
    const sites = catId('lucro', 'Sites')
    const e = createEntry(t.core, entry({ categoryId: sites }))
    const internet = catId('fixa', 'Internet')
    const f = createFixed(t.core, fixedInput({ categoryId: internet }))
    removeCategory(t.core.db, sites)
    removeCategory(t.core.db, internet)
    expect(getEntry(t.core.db, e.id)).toMatchObject({ categoryId: null, categoryName: null, amountCents: 150000 })
    expect(getFixed(t.core, f.id)).toMatchObject({ categoryId: null, categoryName: null })
  })

  it('rejects a category of another kind', () => {
    expect(() => createEntry(t.core, entry({ categoryId: catId('despesa', 'Impostos') }))).toThrow('Essa categoria não pode ser usada aqui.')
    expect(() => createFixed(t.core, fixedInput({ categoryId: catId('lucro', 'Sites') }))).toThrow('não pode ser usada')
  })
})

describe('entries', () => {
  it('creates, updates, filters and deletes', () => {
    const a = createEntry(t.core, entry({ description: 'Site da padaria', date: '2026-11-20', categoryId: catId('lucro', 'Sites'), notes: 'Pagou no Pix' }))
    t.tick()
    const b = createEntry(t.core, entry({ kind: 'despesa', description: 'Domínio .com.br', amountCents: 4000, date: '2026-12-02', categoryId: catId('despesa', 'Domínio e hospedagem') }))
    t.tick()
    const c = createEntry(t.core, entry({ description: 'Manutenção mensal', amountCents: 30000, date: '2026-12-05', categoryId: catId('lucro', 'Manutenção') }))

    expect(listEntries(t.core.db, {}).map((e) => e.id)).toEqual([c.id, b.id, a.id])
    expect(listEntries(t.core.db, { kind: 'lucro' }).map((e) => e.id)).toEqual([c.id, a.id])
    expect(listEntries(t.core.db, { from: '2026-12-01', to: '2026-12-31' }).map((e) => e.id)).toEqual([c.id, b.id])
    expect(listEntries(t.core.db, { categoryId: catId('lucro', 'Sites') }).map((e) => e.id)).toEqual([a.id])

    const updated = updateEntry(t.core, a.id, entry({ description: '  Site da padaria (final) ', amountCents: 160000, date: '2026-11-21' }))
    expect(updated).toMatchObject({ description: 'Site da padaria (final)', amountCents: 160000, date: '2026-11-21', categoryId: null })
    expect(updated.createdAt).toBe(a.createdAt)

    deleteEntry(t.core.db, b.id)
    expect(() => getEntry(t.core.db, b.id)).toThrow('Lançamento não encontrado.')
    expect(() => deleteEntry(t.core.db, b.id)).toThrow('Lançamento não encontrado.')
  })

  it('searches text in description, notes, category and site name, ignoring case and accents', () => {
    const site = createSite(t.core, siteInput({ name: 'Açaí da Praça' }), '55').site
    const a = createEntry(t.core, entry({ description: 'Manutenção do site', categoryId: catId('lucro', 'Outros') }))
    const b = createEntry(t.core, entry({ description: 'Projeto', notes: 'Cliente pediu PROMOÇÃO', categoryId: null }))
    const c = createEntry(t.core, entry({ description: 'Entrega', siteId: site.id }))
    const d = createEntry(t.core, entry({ description: 'Venda', categoryId: catId('lucro', 'Manutenção') }))
    const ids = (text: string) => listEntries(t.core.db, { text }).map((e) => e.id).sort()
    expect(ids('MANUTENCAO')).toEqual([a.id, d.id].sort())
    expect(ids('promocao')).toEqual([b.id])
    expect(ids('acai')).toEqual([c.id])
    expect(ids('praça')).toEqual([c.id])
    expect(ids('%')).toEqual([])
    expect(ids('_')).toEqual([])
  })

  it('validates amounts, dates, sites and descriptions', () => {
    expect(() => createEntry(t.core, entry({ amountCents: 0 }))).toThrow('Informe um valor maior que zero.')
    expect(() => createEntry(t.core, entry({ amountCents: 10.5 }))).toThrow('maior que zero')
    expect(() => createEntry(t.core, entry({ date: '2026-02-30' }))).toThrow('Data inválida.')
    expect(() => createEntry(t.core, entry({ siteId: 999 }))).toThrow('O site escolhido não existe mais.')
    expect(() => createEntry(t.core, entry({ description: '   ' }))).toThrow('Informe a descrição.')
  })

  it('stores the payment method of despesas (Pix or cartão) and never of lucros', () => {
    const d = createEntry(t.core, entry({ kind: 'despesa', categoryId: null, paymentMethod: 'pix' }))
    expect(d.paymentMethod).toBe('pix')
    expect(updateEntry(t.core, d.id, entry({ kind: 'despesa', categoryId: null, paymentMethod: 'cartao' })).paymentMethod).toBe('cartao')
    expect(updateEntry(t.core, d.id, entry({ kind: 'despesa', categoryId: null, paymentMethod: null })).paymentMethod).toBeNull()
    expect(createEntry(t.core, entry({ kind: 'despesa', categoryId: null })).paymentMethod).toBeNull()
    expect(createEntry(t.core, entry({ paymentMethod: 'pix' })).paymentMethod).toBeNull()
    expect(() => createEntry(t.core, entry({ kind: 'despesa', categoryId: null, paymentMethod: 'boleto' as never }))).toThrow('Forma de pagamento inválida.')
  })

  it('deleting a site keeps its entries, unlinked', () => {
    const site = createSite(t.core, siteInput(), '55').site
    const e = createEntry(t.core, entry({ siteId: site.id }))
    expect(getEntry(t.core.db, e.id).siteName).toBe('Padaria Pão Quente')
    removeSite(t.core, site.id)
    expect(getEntry(t.core.db, e.id)).toMatchObject({ siteId: null, siteName: null, amountCents: 150000 })
  })
})

describe('despesas parceladas', () => {
  it('splits the total into monthly entries, leftover cents on the first, day clamped to the month end', () => {
    const first = createEntry(t.core, entry({ kind: 'despesa', description: 'Notebook', amountCents: 100000, date: '2026-12-31', installments: 3, paymentMethod: 'cartao' }))
    expect(first.installment).toEqual({ number: 1, count: 3 })
    const all = listEntries(t.core.db, { kind: 'despesa' }).reverse()
    expect(all.map((e) => [e.date, e.amountCents, e.installment?.number, e.paymentMethod])).toEqual([
      ['2026-12-31', 33334, 1, 'cartao'],
      ['2027-01-31', 33333, 2, 'cartao'],
      ['2027-02-28', 33333, 3, 'cartao'],
    ])
    expect(all.reduce((sum, e) => sum + e.amountCents, 0)).toBe(100000)
  })

  it('1 parcela or a lucro stays a single entry without installment', () => {
    expect(createEntry(t.core, entry({ kind: 'despesa', installments: 1 })).installment).toBeNull()
    expect(createEntry(t.core, entry({ kind: 'lucro', installments: 5 })).installment).toBeNull()
    expect(listEntries(t.core.db, {})).toHaveLength(2)
  })

  it('rejects a total smaller than the number of installments, writing nothing', () => {
    expect(() => createEntry(t.core, entry({ kind: 'despesa', amountCents: 5, installments: 10 }))).toThrow('menor que o número de parcelas')
    expect(() => createEntry(t.core, entry({ kind: 'despesa', installments: 49 }))).toThrow('parcelas')
    expect(listEntries(t.core.db, {})).toHaveLength(0)
  })

  it('editing one installment keeps the others; deleting can remove one or the whole group', () => {
    const first = createEntry(t.core, entry({ kind: 'despesa', amountCents: 40000, installments: 4 }))
    const other = createEntry(t.core, entry({ kind: 'despesa', amountCents: 900 }))
    const parcels = listEntries(t.core.db, { kind: 'despesa' }).filter((e) => e.installment)
    const second = parcels.find((e) => e.installment!.number === 2)!
    const edited = updateEntry(t.core, second.id, entry({ kind: 'despesa', amountCents: 12345, date: second.date }))
    expect(edited.installment).toEqual({ number: 2, count: 4 })
    expect(getEntry(t.core.db, first.id).amountCents).toBe(10000)
    deleteEntry(t.core.db, second.id)
    expect(deleteInstallments(t.core.db, first.id)).toBe(3)
    expect(listEntries(t.core.db, {}).map((e) => e.id)).toEqual([other.id])
    expect(deleteInstallments(t.core.db, other.id)).toBe(1)
  })
})

describe('fixed expense rules', () => {
  const amounts = [
    { fromMonth: '2026-01', amountCents: 10000 },
    { fromMonth: '2026-07', amountCents: 12000 },
    { fromMonth: '2027-01', amountCents: 15000 },
  ]
  it('uses the change with the greatest fromMonth <= M, or the earliest before all of them', () => {
    expect(effectiveAmount(amounts, '2025-06')).toBe(10000)
    expect(effectiveAmount(amounts, '2026-01')).toBe(10000)
    expect(effectiveAmount(amounts, '2026-06')).toBe(10000)
    expect(effectiveAmount(amounts, '2026-07')).toBe(12000)
    expect(effectiveAmount(amounts, '2026-12')).toBe(12000)
    expect(effectiveAmount(amounts, '2030-01')).toBe(15000)
  })
  it('is active from start month to end month, inclusive', () => {
    const fx = { startMonth: '2026-03', endMonth: '2026-08' }
    expect(isActiveIn(fx, '2026-02')).toBe(false)
    expect(isActiveIn(fx, '2026-03')).toBe(true)
    expect(isActiveIn(fx, '2026-08')).toBe(true)
    expect(isActiveIn(fx, '2026-09')).toBe(false)
    expect(isActiveIn({ startMonth: '2026-03', endMonth: null }, '2099-12')).toBe(true)
  })
})

describe('fixed expenses', () => {
  it('changes the amount mid-year without rewriting earlier months', () => {
    const f = createFixed(t.core, fixedInput({ name: 'Aluguel', amountCents: 100000, startMonth: '2026-01' }))
    setFixedAmount(t.core, f.id, '2026-07', 120000)
    const months = summary(t.core, '2026-01', '2026-12')
    expect(months.map((m) => m.fixasCents)).toEqual([...Array(6).fill(100000), ...Array(6).fill(120000)])
    expect(months.reduce((s, m) => s + m.fixasCents, 0)).toBe(6 * 100000 + 6 * 120000)

    // Replacing the change at the same month, and adding a later one.
    setFixedAmount(t.core, f.id, '2026-07', 110000)
    const later = setFixedAmount(t.core, f.id, '2026-10', 130000)
    expect(later.amounts).toEqual([
      { fromMonth: '2026-01', amountCents: 100000 },
      { fromMonth: '2026-07', amountCents: 110000 },
      { fromMonth: '2026-10', amountCents: 130000 },
    ])
    expect(fixedOccurrences(t.core, '2026-06')[0]!.amountCents).toBe(100000)
    expect(fixedOccurrences(t.core, '2026-08')[0]!.amountCents).toBe(110000)
    expect(fixedOccurrences(t.core, '2026-11')[0]!.amountCents).toBe(130000)
    expect(later.currentAmountCents).toBe(130000)
    // Ended before the planned change: the current amount is the last one charged.
    const ended = updateFixed(t.core, f.id, { ...fixedInput({ startMonth: '2026-01', endMonth: '2026-06' }), name: f.name })
    expect(ended.currentAmountCents).toBe(100000)
  })

  it('stops counting after the end month and not before the start month', () => {
    createFixed(t.core, fixedInput({ name: 'Curso', amountCents: 5000, startMonth: '2026-03', endMonth: '2026-05' }))
    const m = summary(t.core, '2026-01', '2026-07')
    expect(m.map((x) => x.fixasCents)).toEqual([0, 0, 5000, 5000, 5000, 0, 0])
    expect(fixedOccurrences(t.core, '2026-06')).toEqual([])
  })

  it('rejects amount changes outside the active months and invalid end months', () => {
    const f = createFixed(t.core, fixedInput({ startMonth: '2026-03', endMonth: '2026-08' }))
    expect(() => setFixedAmount(t.core, f.id, '2026-02', 100)).toThrow('antes do mês de início')
    expect(() => setFixedAmount(t.core, f.id, '2026-09', 100)).toThrow('depois do mês final')
    expect(() => createFixed(t.core, fixedInput({ startMonth: '2026-05', endMonth: '2026-04' }))).toThrow('O mês final não pode ser antes do mês de início.')
    expect(() => updateFixed(t.core, f.id, { ...fixedInput(), endMonth: '2025-12' })).toThrow('O mês final')
  })

  it('reports paid and pending subtotals and counts unpaid ones in the balance', () => {
    const internet = createFixed(t.core, fixedInput({ name: 'Internet', amountCents: 10000, dueDay: 10 }))
    createFixed(t.core, fixedInput({ name: 'Aluguel', amountCents: 150000, dueDay: 5 }))
    createEntry(t.core, entry({ amountCents: 300000, date: '2026-12-03' }))
    createEntry(t.core, entry({ kind: 'despesa', description: 'Hospedagem', amountCents: 20000, date: '2026-12-15' }))
    createEntry(t.core, entry({ amountCents: 99999, date: '2026-11-30' }))

    const paid = setFixedPaid(t.core, internet.id, '2026-12', true)
    expect(paid).toMatchObject({ paid: true, amountCents: 10000, dueDate: '2026-12-10' })
    expect(paid.paidAt).toBe(new Date(2026, 11, 1, 10, 0, 0).toISOString())

    const [dec] = summary(t.core, '2026-12', '2026-12')
    expect(dec).toEqual({
      month: '2026-12',
      lucrosCents: 300000,
      despesasCents: 20000,
      fixasCents: 160000,
      fixasPagasCents: 10000,
      fixasPendentesCents: 150000,
      saldoCents: 300000 - 20000 - 160000,
    })

    // Paying twice keeps the first date; unpaying clears it.
    t.tick(60)
    expect(setFixedPaid(t.core, internet.id, '2026-12', true).paidAt).toBe(paid.paidAt)
    expect(setFixedPaid(t.core, internet.id, '2026-12', false)).toMatchObject({ paid: false, paidAt: null })
    expect(summary(t.core, '2026-12', '2026-12')[0]!.fixasPagasCents).toBe(0)
    expect(() => setFixedPaid(t.core, internet.id, '2025-12', true)).toThrow('não conta neste mês')
  })

  it('returns one summary item per month, empty months included, oldest first', () => {
    createEntry(t.core, entry({ amountCents: 1000, date: '2027-01-31' }))
    const m = summary(t.core, '2026-11', '2027-02')
    expect(m.map((x) => x.month)).toEqual(['2026-11', '2026-12', '2027-01', '2027-02'])
    expect(m.map((x) => x.lucrosCents)).toEqual([0, 0, 1000, 0])
    expect(m[0]).toMatchObject({ despesasCents: 0, fixasCents: 0, saldoCents: 0 })
  })

  it('orders occurrences by due date, clamps the due day and lists upcoming unpaid ones', () => {
    t.setNow(new Date(2027, 1, 20, 9, 0, 0)) // 20 Feb 2027
    const a = createFixed(t.core, fixedInput({ name: 'Cartão', dueDay: 31, startMonth: '2027-01' }))
    const b = createFixed(t.core, fixedInput({ name: 'Aluguel', dueDay: 5, startMonth: '2027-01' }))
    const c = createFixed(t.core, fixedInput({ name: 'Internet', dueDay: 22, startMonth: '2027-01' }))
    expect(fixedOccurrences(t.core, '2027-02').map((o) => [o.name, o.dueDate])).toEqual([
      ['Aluguel', '2027-02-05'],
      ['Internet', '2027-02-22'],
      ['Cartão', '2027-02-28'],
    ])
    // January: Aluguel and Internet were paid, Cartão (31 Jan) was not, so it is still listed as overdue.
    setFixedPaid(t.core, b.id, '2027-01', true)
    setFixedPaid(t.core, c.id, '2027-01', true)
    // Aluguel is overdue, Internet due in 2 days, Cartão in 8; March's Aluguel (5 Mar) is 13 days away.
    expect(upcomingFixed(t.core, 7).map((o) => `${o.name} ${o.dueDate}`)).toEqual(['Cartão 2027-01-31', 'Aluguel 2027-02-05', 'Internet 2027-02-22'])
    expect(upcomingFixed(t.core, 14).map((o) => `${o.name} ${o.dueDate}`)).toEqual([
      'Cartão 2027-01-31', 'Aluguel 2027-02-05', 'Internet 2027-02-22', 'Cartão 2027-02-28', 'Aluguel 2027-03-05',
    ])
    setFixedPaid(t.core, b.id, '2027-02', true)
    setFixedPaid(t.core, a.id, '2027-01', true)
    expect(upcomingFixed(t.core, 7).map((o) => o.fixedId)).toEqual([c.id])
    expect(listFixed(t.core).map((f) => f.id)).toEqual([b.id, c.id, a.id])
  })

  it('keeps unpaid months of earlier months listed as overdue, across the year, for up to three months back', () => {
    // On 1 Dec, November's unpaid bill (due 30 Nov) must not vanish.
    const nov = createFixed(t.core, fixedInput({ name: 'Contador', dueDay: 30, startMonth: '2026-11' }))
    expect(upcomingFixed(t.core, 7).map((o) => `${o.name} ${o.month} ${o.dueDate}`)).toEqual(['Contador 2026-11 2026-11-30'])
    deleteFixed(t.core, nov.id)

    t.setNow(new Date(2027, 0, 1, 10, 0, 0)) // 1 Jan 2027
    const old = createFixed(t.core, fixedInput({ name: 'Internet', dueDay: 10, startMonth: '2026-01' }))
    const dec = createFixed(t.core, fixedInput({ name: 'Aluguel', dueDay: 30, startMonth: '2026-12' }))
    createFixed(t.core, fixedInput({ name: 'Curso', dueDay: 5, startMonth: '2026-06', endMonth: '2026-11' }))
    const list = () => upcomingFixed(t.core, 7).map((o) => `${o.name} ${o.month}`)
    // Never paid: only the last three months are listed (January's Internet is 9 days away). Curso ended in November.
    expect(list()).toEqual(['Curso 2026-10', 'Internet 2026-10', 'Curso 2026-11', 'Internet 2026-11', 'Internet 2026-12', 'Aluguel 2026-12'])
    setFixedPaid(t.core, old.id, '2026-11', true)
    setFixedPaid(t.core, dec.id, '2026-12', true)
    expect(list()).toEqual(['Curso 2026-10', 'Internet 2026-10', 'Curso 2026-11', 'Internet 2026-12'])
    expect(upcomingFixed(t.core, 7).every((o) => !o.paid && o.dueDate < '2027-01-01')).toBe(true)
  })

  it('filters the list and the month by category and by text in name, notes and category', () => {
    const internet = catId('fixa', 'Internet')
    const fibra = createFixed(t.core, fixedInput({ name: 'Fibra', dueDay: 5, categoryId: internet }))
    const aluguel = createFixed(t.core, fixedInput({ name: 'Aluguel', dueDay: 10, notes: 'Sala 100% comercial' }))
    const ids = (list: { id?: number; fixedId?: number }[]) => list.map((x) => x.id ?? x.fixedId)
    expect(ids(listFixed(t.core, { categoryId: internet }))).toEqual([fibra.id])
    expect(ids(listFixed(t.core, { text: 'internet' }))).toEqual([fibra.id]) // category name
    expect(ids(listFixed(t.core, { text: 'SALA' }))).toEqual([aluguel.id]) // notes
    expect(ids(listFixed(t.core, { text: '100%' }))).toEqual([aluguel.id]) // % is plain text
    expect(ids(listFixed(t.core, { text: '0%c' }))).toEqual([])
    expect(ids(fixedOccurrences(t.core, '2026-12', { text: 'fibra' }))).toEqual([fibra.id])
    expect(ids(fixedOccurrences(t.core, '2026-12', { categoryId: internet, text: 'aluguel' }))).toEqual([])
    expect(ids(fixedOccurrences(t.core, '2026-12', {}))).toEqual([fibra.id, aluguel.id])
  })

  it('updates everything but the amount and deletes with its history', () => {
    const f = createFixed(t.core, fixedInput())
    setFixedAmount(t.core, f.id, '2026-06', 20000)
    setFixedPaid(t.core, f.id, '2026-03', true)
    const u = updateFixed(t.core, f.id, { name: 'Fibra', dueDay: 15, categoryId: catId('fixa', 'Internet'), startMonth: '2026-01', endMonth: '2026-12', notes: 'plano 500' })
    expect(u).toMatchObject({ name: 'Fibra', dueDay: 15, categoryName: 'Internet', endMonth: '2026-12', notes: 'plano 500' })
    expect(u.amounts).toHaveLength(2)
    expect(fixedOccurrences(t.core, '2026-03')[0]!.paid).toBe(true)
    deleteFixed(t.core, f.id)
    expect(() => getFixed(t.core, f.id)).toThrow('Despesa fixa não encontrada.')
    expect(summary(t.core, '2026-01', '2026-12').every((m) => m.fixasCents === 0)).toBe(true)
  })
})
