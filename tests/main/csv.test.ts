import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildCsv, csvCell, defaultCsvName, toCsv } from '../../src/main/finance/csv'
import { createEntry } from '../../src/main/finance/entries'
import { createFixed, setFixedPaid } from '../../src/main/finance/fixed'
import { listCategories } from '../../src/main/categories/categories'
import { entry, fixedInput, makeStore } from './helpers'

let t: ReturnType<typeof makeStore>
beforeEach(() => { t = makeStore() })
afterEach(() => t.cleanup())

describe('csv cells', () => {
  it('quotes every cell and doubles inner quotes', () => {
    expect(csvCell('Padaria')).toBe('"Padaria"')
    expect(csvCell('Site "premium"; ok')).toBe('"Site ""premium""; ok"')
    expect(csvCell('linha 1\r\nlinha 2')).toBe('"linha 1\nlinha 2"')
  })

  it.each(['=1+1', '+5511999', '-2', '@SOMA(A1)', '\tx', '\rx', '=HYPERLINK("http://x")'])('neutralises %j so Excel does not run it', (v) => {
    const cell = csvCell(v)
    expect(cell.startsWith(`"'`)).toBe(true)
  })

  it('writes BOM, semicolons and CRLF', () => {
    const csv = toCsv([['a', 'b'], ['1', '2']])
    expect(csv).toBe('﻿"a";"b"\r\n"1";"2"\r\n')
  })
})

describe('csv export', () => {
  it('exports entries with pt-BR dates and amounts, for the requested kind only', () => {
    const sites = listCategories(t.core.db, 'lucro').find((c) => c.name === 'Sites')!.id
    createEntry(t.core, entry({ description: 'Site da padaria', amountCents: 123456, date: '2026-12-05', categoryId: sites, notes: '=cmd|calc' }))
    createEntry(t.core, entry({ kind: 'despesa', description: 'Domínio', amountCents: 4000, date: '2026-12-02' }))
    const csv = buildCsv(t.core, { type: 'lucros', filter: { kind: 'despesa', from: '2026-12-01', to: '2026-12-31' } })
    const lines = csv.slice(1).split('\r\n')
    expect(csv.startsWith('﻿')).toBe(true)
    expect(lines[0]).toBe('"Data";"Descrição";"Categoria";"Site";"Valor (R$)";"Observações"')
    expect(lines[1]).toBe(`"05/12/2026";"Site da padaria";"Sites";"";"1234,56";"'=cmd|calc"`)
    expect(lines).toHaveLength(3)
    expect(lines[2]).toBe('')
  })

  it('exports the fixed expenses of a month with paid and pending', () => {
    const a = createFixed(t.core, fixedInput({ name: 'Aluguel', amountCents: 150000, dueDay: 31, startMonth: '2026-01' }))
    createFixed(t.core, fixedInput({ name: 'Internet', amountCents: 9990, dueDay: 10, startMonth: '2026-01' }))
    setFixedPaid(t.core, a.id, '2026-11', true)
    const lines = buildCsv(t.core, { type: 'fixas', month: '2026-11' }).slice(1).split('\r\n')
    expect(lines[0]).toBe('"Nome";"Vencimento";"Categoria";"Valor (R$)";"Situação";"Pago em"')
    expect(lines[1]).toBe('"Internet";"10/11/2026";"";"99,90";"Pendente";""')
    expect(lines[2]).toBe('"Aluguel";"30/11/2026";"";"1500,00";"Paga";"01/12/2026"')
  })

  it('exports only the fixed expenses that match the filter on screen', () => {
    const internet = listCategories(t.core.db, 'fixa').find((c) => c.name === 'Internet')!.id
    createFixed(t.core, fixedInput({ name: 'Fibra óptica', dueDay: 5, categoryId: internet, startMonth: '2026-01' }))
    createFixed(t.core, fixedInput({ name: 'Plano de celular', dueDay: 8, categoryId: internet, startMonth: '2026-01', notes: 'chip da empresa' }))
    createFixed(t.core, fixedInput({ name: 'Aluguel', dueDay: 10, startMonth: '2026-01', notes: 'sala comercial' }))
    const names = (filter?: { categoryId?: number; text?: string }) =>
      buildCsv(t.core, { type: 'fixas', month: '2026-11', filter }).slice(1).split('\r\n').slice(1, -1).map((l) => l.split(';')[0])
    expect(names()).toEqual(['"Fibra óptica"', '"Plano de celular"', '"Aluguel"'])
    expect(names({ categoryId: internet })).toEqual(['"Fibra óptica"', '"Plano de celular"'])
    expect(names({ text: 'OPTICA' })).toEqual(['"Fibra óptica"'])
    expect(names({ text: 'empresa', categoryId: internet })).toEqual(['"Plano de celular"'])
    expect(names({ text: '  ' })).toHaveLength(3)
    expect(names({ text: 'nada disso' })).toEqual([])
  })

  it('suggests a file name', () => {
    const now = new Date(2026, 11, 1)
    expect(defaultCsvName({ type: 'lucros', filter: { from: '2026-12-01', to: '2026-12-31' } }, now)).toBe('lucros-2026-12.csv')
    expect(defaultCsvName({ type: 'despesas', filter: { from: '2026-01-01', to: '2026-06-30' } }, now)).toBe('despesas-2026-01-01-a-2026-06-30.csv')
    expect(defaultCsvName({ type: 'despesas', filter: {} }, now)).toBe('despesas-2026-12-01.csv')
    expect(defaultCsvName({ type: 'fixas', month: '2026-11' }, now)).toBe('despesas-fixas-2026-11.csv')
  })
})
