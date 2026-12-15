// Fake data for the Finanças screenshots only. Stateful in memory, so create/edit/delete/paid work during a run.
// Dates are relative to today so the page always has a current month with content.
const pad = (n) => String(n).padStart(2, '0')
const now = new Date()
const ym = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
const addM = (m, n) => { const [y, mo] = m.split('-').map(Number); return ym(new Date(y, mo - 1 + n, 1)) }
const daysIn = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo, 0).getDate() }
const cm = ym(now)
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const categories = [
  ...['Sites', 'Manutenção', 'Consultoria', 'Hospedagem recorrente'].map((name, i) => ({ id: 1 + i, kind: 'lucro', name })),
  ...['Ferramentas', 'Domínios e hospedagem', 'Marketing', 'Impostos', 'Equipamento'].map((name, i) => ({ id: 11 + i, kind: 'despesa', name })),
  ...['Moradia', 'Internet e telefone', 'Assinaturas', 'Impostos', 'Transporte'].map((name, i) => ({ id: 21 + i, kind: 'fixa', name })),
]
let nextCategory = 40
const catName = (id) => (categories.find((c) => c.id === id) || {}).name || null

const sites = [
  [1, 'Padaria Doce Vida'], [2, 'Clínica Sorriso Pleno'], [3, 'Studio Bela Forma'],
  [4, 'Advocacia Martins & Lima'], [5, 'Pizzaria Forno a Lenha'], [6, 'Barbearia do Zé'],
].map(([id, name]) => ({
  id, name, sourceType: 'url', source: 'https://exemplo.com.br', clientName: '', whatsapp: '', priceCents: null, deliveryDate: null, notes: '',
  progress: 'concluido', contactStatus: null, contactStatusAt: null, previewState: 'none', previewUrl: null, previewKind: null, previewError: null,
  createdAt: now.toISOString(), updatedAt: now.toISOString(),
}))
const siteName = (id) => (sites.find((s) => s.id === id) || {}).name || null

let nextEntry = 1
const entries = []
const add = (kind, month, day, description, cents, categoryId, siteId, notes = '') => {
  entries.push({
    id: nextEntry++, kind, description, amountCents: cents, date: `${month}-${pad(Math.min(day, daysIn(month)))}`,
    categoryId, categoryName: catName(categoryId), siteId, siteName: siteName(siteId), paymentMethod: kind === 'despesa' ? (nextEntry % 2 ? 'pix' : 'cartao') : null, installment: null, notes, createdAt: now.toISOString(),
  })
}
const lucroTemplates = [
  [3, 'Site institucional', 280000, 1, 1, 'Entrada de 50% e restante na entrega'],
  [8, 'Loja virtual: parcela 1', 190000, 1, 3, ''],
  [11, 'Manutenção mensal', 45000, 2, 2, ''],
  [17, 'Landing page de promoção', 90000, 1, 6, 'Pago por Pix'],
  [24, 'Consultoria de SEO local', 60000, 3, null, ''],
]
const despesaTemplates = [
  [2, 'Renovação do domínio .com.br', 4000, 12, null, ''],
  [6, 'Licença do editor de imagens', 14900, 11, null, ''],
  [13, 'Impulsionamento no Instagram', 25000, 13, 5, 'Campanha de abertura'],
  [21, 'Fones de ouvido para reuniões', 32990, 15, null, ''],
]
for (let back = 0; back <= 5; back++) {
  const m = addM(cm, -back)
  lucroTemplates.forEach(([day, d, cents, cat, site, notes], i) => {
    if (back > 0 && i === 4 && back % 2 === 0) return
    add('lucro', m, day, d, Math.round((cents * (1 - back * 0.07)) / 100) * 100 + (i % 2) * 50, cat, site, notes)
  })
  despesaTemplates.forEach(([day, d, cents, cat, site, notes], i) => {
    if (back > 0 && i === 3 && back !== 3) return
    add('despesa', m, day, d, cents + back * 130, cat, site, notes)
  })
}

// Despesa parcelada: notebook em 10x, começou 2 meses atrás.
for (let i = 0; i < 10; i++) {
  add('despesa', addM(cm, i - 2), 9, 'Notebook para edição', 450000 / 10, 15, null)
  Object.assign(entries[entries.length - 1], { paymentMethod: 'cartao', installment: { number: i + 1, count: 10 } })
}

let nextFixed = 1
const fixed = [
  ['Aluguel do escritório', 5, 21, addM(cm, -8), null, [[addM(cm, -8), 180000], [addM(cm, -2), 195000]], 'Reajuste anual do contrato'],
  ['Internet fibra', 12, 22, addM(cm, -10), null, [[addM(cm, -10), 12990]], ''],
  ['Hospedagem dos sites', 20, 23, addM(cm, -9), null, [[addM(cm, -9), 8990]], ''],
  ['Guia do MEI (DAS)', 20, 24, addM(cm, -11), null, [[addM(cm, -11), 7560]], ''],
  ['Assinatura de design', 31, 23, addM(cm, -7), addM(cm, -1), [[addM(cm, -7), 6200]], 'Cancelada'],
  ['Plano de celular', 15, 22, addM(cm, -6), null, [[addM(cm, -6), 7990]], ''],
].map(([name, dueDay, categoryId, startMonth, endMonth, amounts, notes]) => ({
  id: nextFixed++, name, dueDay, categoryId, categoryName: catName(categoryId), startMonth, endMonth, notes,
  amounts: amounts.map(([fromMonth, amountCents]) => ({ fromMonth, amountCents })), currentAmountCents: 0, createdAt: now.toISOString(),
}))
const amountIn = (f, m) => { let v = f.amounts[0].amountCents; for (const a of f.amounts) if (a.fromMonth <= m) v = a.amountCents; return v }
const refresh = (f) => {
  f.categoryName = catName(f.categoryId)
  f.currentAmountCents = amountIn(f, f.endMonth && cm > f.endMonth ? f.endMonth : cm < f.startMonth ? f.startMonth : cm)
  return f
}
fixed.forEach(refresh)

const paid = new Map()
for (const f of fixed) {
  for (let back = 1; back <= 10; back++) {
    const m = addM(cm, -back)
    // Last month stays unpaid for two of them, to show "atrasada".
    if (back === 1 && (f.id === 3 || f.id === 6)) continue
    if (m >= f.startMonth && (!f.endMonth || m <= f.endMonth)) paid.set(`${f.id}:${m}`, `${m}-${pad(Math.min(f.dueDay, 28))}T12:00:00.000Z`)
  }
}
paid.set(`2:${cm}`, now.toISOString())

const occurrencesOf = (m) => fixed
  .filter((f) => m >= f.startMonth && (!f.endMonth || m <= f.endMonth))
  .map((f) => ({
    fixedId: f.id, name: f.name, month: m, dueDate: `${m}-${pad(Math.min(f.dueDay, daysIn(m)))}`, amountCents: amountIn(f, m),
    paid: paid.has(`${f.id}:${m}`), paidAt: paid.get(`${f.id}:${m}`) || null, categoryId: f.categoryId, categoryName: f.categoryName,
  }))
  .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

// The tab's FixedFilter, as main applies it. The mock passes a context object last, so a missing filter is not mistaken for one.
const fixedMatches = (f, filter) => !filter || 'settings' in filter
  || ((!filter.categoryId || f.categoryId === filter.categoryId) && (!filter.text || norm([f.name, f.notes, f.categoryName].join(' ')).includes(norm(filter.text))))

const sum = (list) => list.reduce((s, x) => s + x.amountCents, 0)
const summaryOf = (m) => {
  const occ = occurrencesOf(m)
  const lucros = sum(entries.filter((e) => e.kind === 'lucro' && e.date.startsWith(m)))
  const despesas = sum(entries.filter((e) => e.kind === 'despesa' && e.date.startsWith(m)))
  const fixas = sum(occ)
  const pagas = sum(occ.filter((o) => o.paid))
  return { month: m, lucrosCents: lucros, despesasCents: despesas, fixasCents: fixas, fixasPagasCents: pagas, fixasPendentesCents: fixas - pagas, saldoCents: lucros - despesas - fixas }
}
const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms))

module.exports = {
  'categories.list': async (kind) => categories.filter((c) => !kind || c.kind === kind),
  'categories.create': async (kind, name) => {
    if (categories.some((c) => c.kind === kind && norm(c.name) === norm(name))) throw new Error('Já existe uma categoria com esse nome.')
    const c = { id: nextCategory++, kind, name }
    categories.push(c)
    return c
  },
  'sites.list': async () => sites,
  'finance.summary': async (from, to) => {
    const out = []
    for (let m = from; m <= to; m = addM(m, 1)) out.push(summaryOf(m))
    return out
  },
  'finance.listEntries': async (f = {}) => entries
    .filter((e) => (!f.kind || e.kind === f.kind) && (!f.from || e.date >= f.from) && (!f.to || e.date <= f.to) && (!f.categoryId || e.categoryId === f.categoryId)
      && (!f.text || norm([e.description, e.notes, e.categoryName, e.siteName].join(' ')).includes(norm(f.text))))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
  'finance.createEntry': async (input) => {
    await wait()
    add(input.kind, input.date.slice(0, 7), Number(input.date.slice(8)), input.description, input.amountCents, input.categoryId, input.siteId, input.notes)
    return entries[entries.length - 1]
  },
  'finance.updateEntry': async (id, input) => {
    await wait()
    const e = entries.find((x) => x.id === id)
    Object.assign(e, { description: input.description, amountCents: input.amountCents, date: input.date, categoryId: input.categoryId, categoryName: catName(input.categoryId), siteId: input.siteId, siteName: siteName(input.siteId), paymentMethod: input.kind === 'despesa' ? input.paymentMethod ?? null : null, notes: input.notes })
    return e
  },
  'finance.deleteEntry': async (id) => { entries.splice(entries.findIndex((x) => x.id === id), 1) },
  'finance.deleteInstallments': async (id) => { entries.splice(entries.findIndex((x) => x.id === id), 1); return 1 },
  'finance.listFixed': async (filter) => fixed.filter((f) => fixedMatches(f, filter)).map((f) => ({ ...f })),
  'finance.createFixed': async (input) => {
    await wait()
    const f = refresh({ id: nextFixed++, name: input.name, dueDay: input.dueDay, categoryId: input.categoryId, startMonth: input.startMonth, endMonth: input.endMonth, notes: input.notes, amounts: [{ fromMonth: input.startMonth, amountCents: input.amountCents }], currentAmountCents: 0, createdAt: now.toISOString() })
    fixed.push(f)
    return f
  },
  'finance.updateFixed': async (id, u) => { await wait(); const f = fixed.find((x) => x.id === id); Object.assign(f, u); return refresh(f) },
  'finance.setFixedAmount': async (id, fromMonth, amountCents) => {
    await wait()
    const f = fixed.find((x) => x.id === id)
    f.amounts = f.amounts.filter((a) => a.fromMonth !== fromMonth).concat({ fromMonth, amountCents }).sort((a, b) => a.fromMonth.localeCompare(b.fromMonth))
    return refresh(f)
  },
  'finance.deleteFixed': async (id) => { fixed.splice(fixed.findIndex((x) => x.id === id), 1) },
  'finance.fixedOccurrences': async (m, filter) => occurrencesOf(m).filter((o) => fixedMatches(fixed.find((f) => f.id === o.fixedId), filter)),
  'finance.setFixedPaid': async (id, m, value) => {
    await wait(150)
    if (value) paid.set(`${id}:${m}`, new Date().toISOString())
    else paid.delete(`${id}:${m}`)
    return occurrencesOf(m).find((o) => o.fixedId === id)
  },
  'finance.exportCsv': async (req) => `C:\\Users\\voce\\Documents\\${req.type}-${req.month || cm}.csv`,
}
