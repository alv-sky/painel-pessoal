// Fixture for the Início page (screenshots only). The numbers differ by month, so the period selector visibly changes them.
// Tracking starts in 2025-12: the 12-month period therefore has no previous period and shows "sem comparação".
const DAY = 86_400_000
const ago = (days, hours = 0) => new Date(Date.now() - days * DAY - hours * 3_600_000).toISOString()
const pad = (n) => String(n).padStart(2, '0')
const ym = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
const today = new Date()
const thisMonth = ym(today)
const iso = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
const inDays = (n) => iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() + n))

// Reais per month, from 2025-12 (index 0) to the current month (index 12).
const LUCROS = [3200, 4100, 3800, 5200, 4700, 6100, 5600, 7200, 6400, 8100, 7400, 8900, 5200]
const DESPESAS = [820, 940, 760, 1180, 900, 1320, 1050, 1410, 1190, 1560, 1230, 1480, 960]
const FIXAS = [1100, 1100, 1100, 1250, 1250, 1250, 1250, 1390, 1390, 1390, 1390, 1390, 1390]

function monthIndex(month) {
  const [y, m] = month.split('-').map(Number)
  const nowIndex = today.getFullYear() * 12 + today.getMonth()
  return 12 - (nowIndex - (y * 12 + (m - 1)))
}
function monthsBetween(from, to) {
  const out = []
  let [y, m] = from.split('-').map(Number)
  const [ty, tm] = to.split('-').map(Number)
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${pad(m)}`)
    m += 1
    if (m > 12) { m = 1; y += 1 }
  }
  return out
}
function summaryOf(month) {
  const i = monthIndex(month)
  const known = i >= 0 && i < LUCROS.length
  const lucros = known ? LUCROS[i] * 100 : 0
  const despesas = known ? DESPESAS[i] * 100 : 0
  const fixas = known ? FIXAS[i] * 100 : 0
  const pagas = month === thisMonth ? Math.round(fixas * 0.4) : fixas
  return { month, lucrosCents: lucros, despesasCents: despesas, fixasCents: fixas, fixasPagasCents: pagas, fixasPendentesCents: fixas - pagas, saldoCents: lucros - despesas - fixas }
}

const site = (id, name, clientName, whatsapp, progress, contactStatus, statusDaysAgo) => ({
  id, name, sourceType: 'url', source: `https://exemplo-${id}.com.br`, clientName, whatsapp, priceCents: 90000 + id * 15000, deliveryDate: null, notes: '',
  progress, contactStatus, contactStatusAt: contactStatus ? ago(statusDaysAgo) : null,
  previewState: 'none', previewUrl: null, previewKind: null, previewError: null, createdAt: ago(40 - id), updatedAt: ago(2),
})
const SITES = [
  site(11, 'Ateliê Flor de Sal', 'Marina Duarte', '+5541998877665', 'concluido', null, 0),
  site(10, 'Advocacia Moraes & Filhos', 'Dr. Paulo Moraes', '+5511977665544', 'em_desenvolvimento', null, 0),
  site(9, 'Loja Vento Sul', 'Rogério Lima', '', 'concluido', null, 0),
  site(8, 'Escola de Idiomas Horizonte', 'Camila Nogueira', '+5551991122334', 'em_desenvolvimento', null, 0),
  site(7, 'Pet Shop Rabo Feliz', 'Juliana Menezes', '+5585996655443', 'concluido', 'proposta negada', 12),
  site(6, 'Café Ouro Preto', 'Antônio Barros', '+5531992233445', 'concluido', 'proposta aceita', 9),
  site(5, 'Mercado Boa Safra', 'Sérgio Almeida', '+5562981234567', 'concluido', 'mensagem enviada', 1),
  site(4, 'Barbearia Ferro & Navalha', 'Diego Martins', '+5521987651234', 'concluido', 'mensagem enviada', 4),
  site(3, 'Odontologia Dra. Helena Prado', 'Helena Prado', '+5531988776655', 'concluido', 'mensagem enviada', 6),
  site(2, 'Studio Lume Fotografia', 'Bianca Teixeira', '+5521991234567', 'concluido', null, 0),
  site(1, 'Padaria Estrela do Bairro', 'Dona Neusa', '+5511987654321', 'concluido', null, 0),
]

let upcoming = [
  { fixedId: 1, name: 'Internet fibra', month: ym(new Date(today.getFullYear(), today.getMonth() - 1, 1)), dueDate: inDays(-3), amountCents: 11990, paid: false, paidAt: null, categoryId: null, categoryName: null },
  { fixedId: 2, name: 'Hospedagem VPS', month: thisMonth, dueDate: inDays(2), amountCents: 8900, paid: false, paidAt: null, categoryId: null, categoryName: null },
  { fixedId: 3, name: 'Domínios (registro.br)', month: thisMonth, dueDate: inDays(4), amountCents: 15400, paid: false, paidAt: null, categoryId: null, categoryName: null },
  { fixedId: 4, name: 'Contador MEI', month: thisMonth, dueDate: inDays(6), amountCents: 7500, paid: false, paidAt: null, categoryId: null, categoryName: null },
]

const ACTIVITY = [
  { id: 'a1', type: 'lucro', title: 'Site da Padaria Estrela', detail: 'Entrada 1 de 2', amountCents: 120000, at: ago(0, 2) },
  { id: 'a2', type: 'status', title: 'Barbearia Ferro & Navalha', detail: 'mensagem enviada', amountCents: null, at: ago(0, 5) },
  { id: 'a3', type: 'despesa', title: 'Licença de tema premium', detail: 'Ferramentas', amountCents: 24900, at: ago(1) },
  { id: 'a4', type: 'fixa_paga', title: 'Plano de celular', detail: 'Despesa fixa de dezembro', amountCents: 6990, at: ago(1, 4) },
  { id: 'a5', type: 'site_concluido', title: 'Ateliê Flor de Sal', detail: 'Marcado como concluído', amountCents: null, at: ago(2) },
  { id: 'a6', type: 'status', title: 'Café Ouro Preto', detail: 'proposta aceita', amountCents: null, at: ago(2, 6) },
  { id: 'a7', type: 'lucro', title: 'Manutenção mensal, Café Ouro Preto', detail: 'Recorrente', amountCents: 45000, at: ago(3) },
  { id: 'a8', type: 'site_criado', title: 'Advocacia Moraes & Filhos', detail: 'Em desenvolvimento', amountCents: null, at: ago(4) },
]

const full = {
  'finance.summary': async (from, to) => monthsBetween(from, to).map(summaryOf),
  'finance.upcomingFixed': async () => upcoming.map((u) => ({ ...u })),
  'finance.listFixed': async () => upcoming.map((u) => ({ id: u.fixedId, name: u.name })),
  'finance.setFixedPaid': async (fixedId) => {
    const found = upcoming.find((u) => u.fixedId === fixedId)
    upcoming = upcoming.filter((u) => u.fixedId !== fixedId)
    return { ...found, paid: true, paidAt: new Date().toISOString() }
  },
  'sites.list': async () => SITES.map((s) => ({ ...s })),
  'data.recentActivity': async (limit) => ACTIVITY.slice(0, limit),
  'settings.get': async (ctx) => { ctx.settings.monthlyGoalCents = 800000; return ctx.settings },
}

// INICIO_VARIANT=parcial: only a fixed expense exists (empty chart, funnel and lists). INICIO_VARIANT=erro: every call fails.
const variant = (typeof process !== 'undefined' && process.env && process.env.INICIO_VARIANT) || ''
const variants = {
  parcial: {
    'finance.summary': async (from, to) => monthsBetween(from, to).map((month) => ({ month, lucrosCents: 0, despesasCents: 0, fixasCents: 0, fixasPagasCents: 0, fixasPendentesCents: 0, saldoCents: 0 })),
    'finance.upcomingFixed': async () => [],
    'sites.list': async () => [],
    'data.recentActivity': async () => [],
    'settings.get': async (ctx) => { ctx.settings.monthlyGoalCents = null; return ctx.settings },
  },
  erro: Object.fromEntries(Object.keys(full).filter((k) => k !== 'settings.get').map((k) => [k, async () => { throw new Error('Não foi possível ler os dados. Falha simulada.') }])),
}
module.exports = { ...full, ...(variants[variant] || {}) }

// Economias (card do Início).
module.exports['savings.list'] = async () => [
  { id: 1, name: 'Reserva de emergência', amountCents: 1250000, notes: '', updatedAt: '2026-12-06T12:00:00.000Z' },
  { id: 2, name: 'Poupança', amountCents: 430000, notes: '', updatedAt: '2026-12-06T12:00:00.000Z' },
]
