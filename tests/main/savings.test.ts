import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createSaving, deleteSaving, depositSaving, listSavings, updateSaving, withdrawSaving } from '../../src/main/savings/savings'
import { removeCategory } from '../../src/main/categories/categories'
import { listEntries } from '../../src/main/finance/entries'
import { summary } from '../../src/main/finance/summary'
import { makeStore } from './helpers'

let t: ReturnType<typeof makeStore>
beforeEach(() => { t = makeStore() })
afterEach(() => t.cleanup())

describe('economias', () => {
  it('cria, lista (maior valor primeiro), edita e apaga', () => {
    const a = createSaving(t.core, { name: '  Poupança ', amountCents: 50000, notes: '' })
    const b = createSaving(t.core, { name: 'Reserva', amountCents: 120000, notes: 'Nubank' })
    expect(a.name).toBe('Poupança')
    expect(listSavings(t.core.db).map((s) => s.id)).toEqual([b.id, a.id])

    t.tick()
    const edited = updateSaving(t.core, a.id, { name: 'Poupança', amountCents: 200000, notes: 'Caixa' })
    expect(edited.amountCents).toBe(200000)
    expect(edited.updatedAt).not.toBe(a.updatedAt)
    expect(listSavings(t.core.db)[0]!.id).toBe(a.id)

    deleteSaving(t.core.db, b.id)
    expect(listSavings(t.core.db)).toHaveLength(1)
  })

  it('uma economia zerada por retirada ainda pode ser editada (renomear)', () => {
    const s = createSaving(t.core, { name: 'Poupança', amountCents: 10000, notes: '' })
    withdrawSaving(t.core, s.id, { amountCents: 10000, date: '2026-12-01' })
    expect(updateSaving(t.core, s.id, { name: 'Reserva', amountCents: 0, notes: '' })).toMatchObject({ name: 'Reserva', amountCents: 0 })
    expect(() => updateSaving(t.core, s.id, { name: 'Reserva', amountCents: -1, notes: '' })).toThrow(/maior que zero/)
  })

  it('recusa nome vazio, valor inválido e id inexistente', () => {
    expect(() => createSaving(t.core, { name: ' ', amountCents: 100, notes: '' })).toThrow(/nome/)
    expect(() => createSaving(t.core, { name: 'X', amountCents: 0, notes: '' })).toThrow(/maior que zero/)
    expect(() => deleteSaving(t.core.db, 999)).toThrow(/não encontrada/)
  })

  it('criar sem marcar não lança nada em Finanças; marcando lança uma despesa', () => {
    createSaving(t.core, { name: 'Antiga', amountCents: 10000, notes: '' }, null)
    expect(listEntries(t.core.db, {})).toHaveLength(0)
    createSaving(t.core, { name: 'Nova', amountCents: 30000, notes: '' }, '2026-12-01')
    const [e] = listEntries(t.core.db, {})
    expect(e).toMatchObject({ kind: 'despesa', amountCents: 30000, date: '2026-12-01', description: 'Guardado em Nova', categoryName: 'Economias' })
  })

  it('guardar lança despesa e retirar lança lucro, e o saldo do mês acompanha', () => {
    const s = createSaving(t.core, { name: 'Poupança', amountCents: 10000, notes: '' })
    expect(depositSaving(t.core, s.id, { amountCents: 5000, date: '2026-12-02' }).amountCents).toBe(15000)
    expect(withdrawSaving(t.core, s.id, { amountCents: 15000, date: '2026-12-03' }).amountCents).toBe(0)

    const entries = listEntries(t.core.db, {})
    expect(entries.map((e) => [e.kind, e.amountCents, e.categoryName])).toEqual([
      ['lucro', 15000, 'Retirada de economias'],
      ['despesa', 5000, 'Economias'],
    ])
    const [month] = summary(t.core, '2026-12', '2026-12')
    expect(month!.despesasCents).toBe(5000)
    expect(month!.lucrosCents).toBe(15000)
  })

  it('não retira mais do que está guardado, e nada muda quando falha', () => {
    const s = createSaving(t.core, { name: 'Poupança', amountCents: 10000, notes: '' })
    expect(() => withdrawSaving(t.core, s.id, { amountCents: 10001, date: '2026-12-03' })).toThrow(/mais do que está guardado/)
    expect(listSavings(t.core.db)[0]!.amountCents).toBe(10000)
    expect(listEntries(t.core.db, {})).toHaveLength(0)
  })

  it('reusa a categoria automática e a recria se foi apagada', () => {
    const s = createSaving(t.core, { name: 'Poupança', amountCents: 10000, notes: '' })
    depositSaving(t.core, s.id, { amountCents: 100, date: '2026-12-02' })
    depositSaving(t.core, s.id, { amountCents: 100, date: '2026-12-02' })
    const ids = new Set(listEntries(t.core.db, {}).map((e) => e.categoryId))
    expect(ids.size).toBe(1)
    removeCategory(t.core.db, [...ids][0]!)
    depositSaving(t.core, s.id, { amountCents: 100, date: '2026-12-02' })
    expect(listEntries(t.core.db, {})[0]!.categoryName).toBe('Economias')
  })
})
