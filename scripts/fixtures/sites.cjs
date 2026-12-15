// Fake data for the screenshot harness only (never shipped). Used by: UI_TAG=sites
const now = Date.now()
const ago = (days, hours = 0) => new Date(now - days * 86_400_000 - hours * 3_600_000).toISOString()

// Vector "screenshots" of made-up client sites: sharp at any size, no network, no stock photos.
function shot(title, tagline, bg, ink, accent, alt) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='1600' height='1000' viewBox='0 0 1600 1000' font-family='Segoe UI, Arial, sans-serif'>
<rect width='1600' height='1000' fill='${bg}'/>
<rect width='1600' height='84' fill='${alt}'/>
<text x='64' y='54' font-size='30' font-weight='700' fill='${ink}'>${esc(title)}</text>
<g fill='${ink}' opacity='.8' font-size='22'><text x='1000' y='53'>Início</text><text x='1110' y='53'>Serviços</text><text x='1250' y='53'>Sobre</text></g>
<rect x='1390' y='24' width='150' height='38' rx='19' fill='${accent}'/>
<text x='1465' y='50' font-size='20' font-weight='700' text-anchor='middle' fill='${bg}'>Contato</text>
<rect x='64' y='170' width='700' height='560' rx='28' fill='${accent}' opacity='.9'/>
<circle cx='520' cy='330' r='150' fill='${alt}' opacity='.55'/>
<rect x='150' y='470' width='520' height='190' rx='20' fill='${alt}' opacity='.5'/>
<text x='860' y='260' font-size='72' font-weight='800' fill='${ink}'>${esc(title)}</text>
<text x='860' y='346' font-size='72' font-weight='800' fill='${accent}'>${esc(tagline)}</text>
<rect x='860' y='400' width='560' height='16' rx='8' fill='${ink}' opacity='.25'/>
<rect x='860' y='436' width='470' height='16' rx='8' fill='${ink}' opacity='.25'/>
<rect x='860' y='520' width='250' height='64' rx='32' fill='${accent}'/>
<text x='985' y='561' font-size='24' font-weight='700' text-anchor='middle' fill='${bg}'>Fale conosco</text>
<g>
<rect x='64' y='790' width='460' height='170' rx='24' fill='${alt}'/><rect x='570' y='790' width='460' height='170' rx='24' fill='${alt}'/><rect x='1076' y='790' width='460' height='170' rx='24' fill='${alt}'/>
<rect x='96' y='826' width='200' height='18' rx='9' fill='${accent}'/><rect x='602' y='826' width='200' height='18' rx='9' fill='${accent}'/><rect x='1108' y='826' width='200' height='18' rx='9' fill='${accent}'/>
</g></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

const base = {
  sourceType: 'url', source: '', clientName: '', whatsapp: '', priceCents: null, deliveryDate: null, notes: '',
  progress: 'em_desenvolvimento', contactStatus: null, contactStatusAt: null,
  previewState: 'none', previewUrl: null, previewKind: null, previewError: null,
  createdAt: ago(30), updatedAt: ago(2),
}

const sites = [
  // A capture that failed over an image the user uploaded: main keeps the image (previewUrl) and reports the failure.
  { ...base, id: 11, name: 'Studio Pilates Equilíbrio', source: 'https://pilatesequilibrio.com.br', clientName: 'Beatriz Nunes', whatsapp: '+5511976543210', priceCents: 150000, previewState: 'failed', previewKind: 'upload', previewUrl: shot('Pilates Equilíbrio', 'Studio', '#f3f0fb', '#2b2350', '#7a5cc7', '#e4ddf6'), previewError: 'Endereço não encontrado. Confira se está escrito certo.', createdAt: ago(8) },
  { ...base, id: 10, name: 'Studio Aurora Fotografia', source: 'https://studioaurora.com.br', clientName: 'Helena Duarte', whatsapp: '+5511987654321', priceCents: 240000, deliveryDate: '2026-11-20', progress: 'concluido', contactStatus: 'mensagem enviada', contactStatusAt: ago(5), previewState: 'ok', previewKind: 'captura', previewUrl: shot('Studio Aurora', 'Fotografia', '#f6efe6', '#2d2420', '#c9703b', '#ead9c6'), notes: 'Galeria com 12 ensaios.\nCliente pediu botão de WhatsApp fixo.', createdAt: ago(40) },
  { ...base, id: 9, name: 'Barbearia Navalha de Ouro', source: 'https://navalhadeouro.com.br', clientName: 'Marcos Vinícius', whatsapp: '+5521991234567', priceCents: 180000, progress: 'concluido', previewState: 'ok', previewKind: 'captura', previewUrl: shot('Navalha de Ouro', 'Barbearia', '#15171c', '#f1ecdf', '#d9a441', '#23262e'), createdAt: ago(28) },
  { ...base, id: 8, name: 'Clínica Sorriso Pleno', source: 'https://sorrisopleno.odo.br', clientName: 'Dra. Camila Torres', whatsapp: '+5531988776655', priceCents: 320000, deliveryDate: '2026-12-18', previewState: 'capturing', createdAt: ago(1) },
  { ...base, id: 7, name: 'Padaria Pão & Prosa', source: 'https://paoeprosa.com.br', clientName: 'Seu Antônio', whatsapp: '+5541999887766', priceCents: 150000, progress: 'concluido', contactStatus: 'proposta aceita', contactStatusAt: ago(2, 3), previewState: 'ok', previewKind: 'upload', previewUrl: shot('Pão & Prosa', 'Padaria', '#fff6e0', '#4a2c14', '#b8581f', '#f6e2b8'), createdAt: ago(35) },
  { ...base, id: 6, name: 'Advocacia Moraes & Lima', source: 'https://moraeselima.adv.br', clientName: 'Dr. Paulo Moraes', whatsapp: '+5561981112233', priceCents: 410000, progress: 'concluido', contactStatus: 'proposta negada', contactStatusAt: ago(9), previewState: 'ok', previewKind: 'captura', previewUrl: shot('Moraes & Lima', 'Advocacia', '#eef1f5', '#14213d', '#2f5d9e', '#dde3ec'), createdAt: ago(50) },
  { ...base, id: 5, name: 'Confeitaria Doce Dia', clientName: 'Larissa Prado', priceCents: 120000, deliveryDate: '2026-12-10', notes: 'Aguardando fotos dos bolos.', createdAt: ago(3) },
  { ...base, id: 4, name: 'Personal Rafael Costa', source: 'https://rafaelcosta.fit', clientName: 'Rafael Costa', whatsapp: '+5551997001122', priceCents: 90000, contactStatus: 'mensagem enviada', contactStatusAt: ago(1), previewState: 'failed', previewError: 'Não foi possível abrir https://rafaelcosta.fit: o site demorou demais para responder.', createdAt: ago(12) },
  { ...base, id: 3, name: 'Pet Shop Rabo Feliz', source: 'https://rabofeliz.pet', clientName: 'Juliana Menezes', whatsapp: '', priceCents: 140000, progress: 'concluido', previewState: 'ok', previewKind: 'captura', previewUrl: shot('Rabo Feliz', 'Pet Shop', '#eaf6f1', '#12372a', '#2a9d6f', '#d3ece1'), createdAt: ago(20) },
  { ...base, id: 2, name: 'Oficina Torque Mecânica', sourceType: 'file', source: 'C:\\Projetos\\torque\\index.html', clientName: 'Edson Ribeiro', whatsapp: '+5511955443322', priceCents: 80000, createdAt: ago(6) },
  { ...base, id: 1, name: 'Floricultura Flor de Lis', source: 'https://flordelis.shop', clientName: 'Marta Albuquerque', whatsapp: '+5585996655443', priceCents: 200000, progress: 'concluido', contactStatus: 'mensagem enviada', contactStatusAt: ago(1, 2), previewState: 'ok', previewKind: 'captura', previewUrl: shot('Flor de Lis', 'Floricultura', '#fdf0f3', '#4b1d2c', '#c2456b', '#f6dbe3'), createdAt: ago(15) },
]

const history = {
  10: [{ id: 101, siteId: 10, status: 'mensagem enviada', at: ago(5) }],
  7: [
    { id: 72, siteId: 7, status: 'proposta aceita', at: ago(2, 3) },
    { id: 71, siteId: 7, status: 'mensagem enviada', at: ago(6) },
  ],
  6: [
    { id: 63, siteId: 6, status: 'proposta negada', at: ago(9) },
    { id: 62, siteId: 6, status: null, at: ago(12) },
    { id: 61, siteId: 6, status: 'mensagem enviada', at: ago(16) },
  ],
}

const byId = (id) => sites.find((s) => s.id === id) || sites[0]

module.exports = {
  'sites.list': async () => sites,
  'sites.history': async (id) => history[id] || [],
  'sites.setProgress': async (id, progress) => ({ ...byId(id), progress }),
  'sites.setContactStatus': async (id, status) => ({ ...byId(id), contactStatus: status, contactStatusAt: new Date().toISOString() }),
  'sites.capturePreview': async (id) => byId(id),
  'sites.pickHtmlFile': async () => 'C:\\Projetos\\torque\\index.html',
  'sites.openWhatsApp': async () => undefined,
  'sites.create': async (input) => ({ ...base, ...input, id: 99 }),
  'sites.update': async (id, input) => ({ ...byId(id), ...input }),
  'finance.createEntry': async (input) => ({ ...input, id: 500 }),
}
