import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { STATUS_MENSAGEM_ENVIADA } from '@shared/contract'
import { recentActivity } from '../../src/main/data/activity'
import { search } from '../../src/main/data/search'
import { createEntry } from '../../src/main/finance/entries'
import { createFixed, setFixedAmount, setFixedPaid } from '../../src/main/finance/fixed'
import { createSite, setContactStatus, setProgress } from '../../src/main/sites/sites'
import { likeContains } from '../../src/main/core/text'
import { entry, fixedInput, makeStore, siteInput } from './helpers'

let t: ReturnType<typeof makeStore>
beforeEach(() => { t = makeStore() })
afterEach(() => t.cleanup())

describe('search', () => {
  it('finds sites, entries and fixed expenses, accent and case insensitive', () => {
    const site = createSite(t.core, siteInput({ name: 'Confeitaria São José', clientName: 'João Gonçalves', source: 'saojose.com.br' }), '55').site
    const lucro = createEntry(t.core, entry({ description: 'Site da confeitaria', amountCents: 150000, date: '2026-11-03' }))
    const despesa = createEntry(t.core, entry({ kind: 'despesa', description: 'Fotos', notes: 'banco de imagens pra confeitaria' }))
    const fixa = createFixed(t.core, fixedInput({ name: 'Hospedagem Confeitaria', dueDay: 7 }))

    const r = search(t.core, 'CONFEITÁRIA')
    expect(r.map((x) => `${x.type}:${x.id}`)).toEqual([`site:${site.id}`, `lucro:${lucro.id}`, `despesa:${despesa.id}`, `fixa:${fixa.id}`])
    expect(r[0]).toMatchObject({ title: 'Confeitaria São José', subtitle: 'João Gonçalves · Em desenvolvimento', route: `#/sites?site=${site.id}` })
    expect(r[1]).toMatchObject({ subtitle: 'R$ 1.500,00 · 03/11/2026', route: `#/financas?tab=lucros&id=${lucro.id}` })
    expect(r[2]!.route).toBe(`#/financas?tab=despesas&id=${despesa.id}`)
    expect(r[3]).toMatchObject({ subtitle: 'R$ 100,00 · vence dia 7', route: `#/financas?tab=fixas&id=${fixa.id}` })

    expect(search(t.core, 'joao goncalves').map((x) => x.id)).toEqual([site.id])
    expect(search(t.core, 'saojose.com').map((x) => x.id)).toEqual([site.id])
    expect(search(t.core, '91234-5678').map((x) => x.type)).toEqual(['site'])
    expect(search(t.core, '   ')).toEqual([])
  })

  it('treats % and _ literally', () => {
    createEntry(t.core, entry({ description: 'Desconto de 10% à vista' }))
    createEntry(t.core, entry({ description: 'Outra coisa' }))
    expect(search(t.core, '%')).toHaveLength(1)
    expect(search(t.core, '_')).toHaveLength(0)
    expect(likeContains('50%_a\\b')).toBe('%50\\%\\_a\\\\b%')
  })
})

describe('recent activity', () => {
  it('shows a parcelamento once, with its total and count', () => {
    createEntry(t.core, entry({ description: 'Entrada do site', amountCents: 50000 }))
    t.tick()
    createEntry(t.core, entry({ kind: 'despesa', description: 'Notebook', amountCents: 600000, installments: 10 }))
    expect(recentActivity(t.core, 8).map((i) => [i.title, i.amountCents])).toEqual([['Notebook (10x)', 600000], ['Entrada do site', 50000]])
  })

  it('merges every kind of event, newest first, with the status label as written', () => {
    const site = createSite(t.core, siteInput({ name: 'Ótica Visão', clientName: 'Ana' }), '55').site
    t.tick()
    const f = createFixed(t.core, fixedInput({ name: 'Internet', amountCents: 10000, startMonth: '2026-01' }))
    setFixedAmount(t.core, f.id, '2026-11', 12000)
    t.tick()
    createEntry(t.core, entry({ description: 'Entrada do site', amountCents: 50000 }))
    t.tick()
    setFixedPaid(t.core, f.id, '2026-11', true)
    t.tick()
    setProgress(t.core, site.id, 'concluido')
    t.tick()
    setContactStatus(t.core, site.id, STATUS_MENSAGEM_ENVIADA)
    t.tick()
    setContactStatus(t.core, site.id, null)

    const items = recentActivity(t.core, 10)
    expect(items.map((i) => [i.type, i.title, i.detail, i.amountCents])).toEqual([
      ['status', 'Ótica Visão', 'status removido', null],
      ['status', 'Ótica Visão', 'mensagem enviada', null],
      ['site_concluido', 'Ótica Visão', 'Site concluído', null],
      ['fixa_paga', 'Internet', 'Despesa fixa paga · novembro de 2026', 12000],
      ['lucro', 'Entrada do site', 'Lucro', 50000],
      ['site_criado', 'Ótica Visão', 'Site criado · Ana', null],
    ])
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length)
    expect(recentActivity(t.core, 2)).toHaveLength(2)
  })
})
