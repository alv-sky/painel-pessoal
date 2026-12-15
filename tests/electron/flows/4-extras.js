// Run 5, on run 1's data folder after the caller deleted the background image file (media/bg):
// the missing image falls back to Preto with a message, a file that is not a backup is refused with nothing changed,
// the Despesas fixas text filter narrows the list and its CSV, Enviar WhatsApp on a site in development asks first,
// and "proposta aceita" set with one click on the card offers a Lucro linked to the site.
T.run(async () => {
  const { ok, until, wait, $, $$, byText, go, click, press, fill, dialog } = T
  const api = window.api
  const year = T.month().slice(0, 4)
  // Nothing here reloads the window. A second start means something did (for example the refused restore).
  if (sessionStorage.getItem('flows-5')) { ok('run 5 is not reloaded', false); return }
  sessionStorage.setItem('flows-5', 'started')

  // ---------------------------------------------------------------- background image file gone: back to Preto with a message
  const missing = 'A imagem de fundo não foi encontrada na pasta do app. O fundo voltou para preto.'
  ok('missing image: the message is shown', await until(() => $$('.gd-toast').some((t) => t.textContent.includes(missing))), $$('.gd-toast').map((t) => t.textContent))
  ok('missing image: the window is Preto', await until(() => document.documentElement.dataset.bg === 'preto' && getComputedStyle(document.documentElement).backgroundColor === 'rgb(0, 0, 0)' && $('.gd-app').dataset.theme === 'escuro'))
  const saved = await until(async () => { const s = await api.settings.get(); return s.background.mode === 'preto' && s.background })
  ok('missing image: Preto is saved and the image is reported missing', saved && saved.imageMissing === true && saved.imageUrl === null, saved)
  await go('#/config')
  ok('Configurações selects Preto and says the image was not found',
    await until(() => $('[data-testid=cfg-fundo-preto]').getAttribute('aria-pressed') === 'true' && $('[data-testid=cfg-fundo-imagem]').textContent.includes('Imagem não encontrada')),
    $('[data-testid=cfg-fundo-imagem]')?.textContent)
  console.log('SNAP extras-config')
  await wait(900)

  // ---------------------------------------------------------------- restore from a file that is not a backup
  const entriesBefore = (await api.finance.listEntries({})).length
  await press(() => $('[data-testid=cfg-restaurar]'))
  ok('a file that is not a backup is refused', await until(() => T.text().includes('não é um backup válido')), T.text().slice(-300))
  await wait(800)
  ok('nothing changed after the refused restore', (await api.finance.listEntries({})).length === entriesBefore && entriesBefore === 3 && (await api.sites.list()).length === 1, entriesBefore)

  // ---------------------------------------------------------------- Despesas fixas: text filter, list and CSV
  await api.finance.createFixed({ name: 'Internet fibra', amountCents: 12990, dueDay: 10, categoryId: null, startMonth: `${year}-01`, endMonth: null, notes: 'Plano 500 mega' })
  await go('#/financas?tab=fixas')
  ok('both fixed expenses listed before filtering', await until(() => T.text().includes('Internet fibra') && T.text().includes('Aluguel da sala')))
  fill(await until(() => $('input[aria-label="Buscar despesas fixas"]')), 'ALUGUÉL')
  ok('the text filter (any case and accent) keeps only the match', await until(() => !T.text().includes('Internet fibra') && T.text().includes('Aluguel da sala')))
  const filtered = await api.finance.fixedOccurrences(T.month(), { text: 'aluguel' })
  ok('main filters the occurrences the same way', filtered.length === 1 && filtered[0].name === 'Aluguel da sala', filtered.map((o) => o.name))
  click(await until(() => byText('button', 'Exportar CSV')))
  ok('fixas CSV export reports the saved file', await until(() => T.text().includes('fixas-teste.csv'), 8000))

  // ---------------------------------------------------------------- a site in development: WhatsApp asks first; proposta aceita offers a Lucro
  const site = await api.sites.create({ name: 'Loja Em Obra', sourceType: 'url', source: '', clientName: 'Cliente Dois', whatsapp: '(21) 98765-4321', priceCents: 80000, deliveryDate: null, notes: '', progress: 'em_desenvolvimento' })
  await go('#/sites')
  click(await until(() => $('button[aria-label="Mais ações de Loja Em Obra"]')))
  click(await until(() => $$('[role=menuitem]').find((b) => b.textContent.trim() === 'Enviar WhatsApp')))
  const ask = await until(() => dialog() && dialog().innerText.includes('ainda não está concluído') && dialog())
  ok('Enviar WhatsApp on a site in development asks first', !!ask && !$('[data-testid=abrir-whatsapp]'), ask && ask.innerText)
  click(byText('button', 'Cancelar', ask))
  ok('cancelling opens nothing', await until(() => !dialog()) && !$('[data-testid=abrir-whatsapp]'))

  const chips = await until(() => $('[role=group][aria-label="Status de contato de Loja Em Obra"]'))
  await press(() => byText('button', 'proposta aceita', chips))
  const offer = await until(() => dialog() && dialog().innerText.includes('Registrar o lucro?') && dialog())
  ok('one click on "proposta aceita" saves it and offers a Lucro', !!offer && (await api.sites.list()).find((s) => s.id === site.id).contactStatus === 'proposta aceita')
  click($('[data-testid=criar-lucro]'))
  const lucro = await until(async () => (await api.finance.listEntries({ kind: 'lucro' })).find((e) => e.siteId === site.id))
  ok('the Lucro is created with the site price and linked to the site', lucro && lucro.amountCents === 80000 && lucro.description === 'Site Loja Em Obra', lucro)
  console.log('SNAP extras-sites')
  await wait(900)
  sessionStorage.setItem('flows-5', 'done')
})
