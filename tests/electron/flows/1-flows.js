// Run 1, empty data folder: finance, sites, statuses, WhatsApp, background, CSV and backup through the real UI.
// The harness answers the native dialogs (see harness.json written by the caller).
T.run(async () => {
  const { ok, wait, until, $, byText, go, field, fill, click, press, dialog } = T
  const api = window.api
  const month = T.month()
  const today = T.today()
  const year = month.slice(0, 4)
  const monthNo = Number(month.slice(5))
  if (sessionStorage.getItem('flows-1')) return // a reload after the run must not repeat it
  sessionStorage.setItem('flows-1', 'started')

  ok('first run: no entries, sites or fixed expenses', (await api.finance.listEntries({})).length === 0 && (await api.sites.list()).length === 0 && (await api.finance.listFixed()).length === 0)

  // ---------------------------------------------------------------- lucro: add, edit, delete through the form
  const entryForm = async (hash, values) => {
    await go(hash)
    const d = await until(dialog)
    for (const [label, value] of Object.entries(values)) {
      const el = field(label, d)
      if (el instanceof HTMLSelectElement) fill(el, [...el.options].find((o) => o.text === value).value)
      else fill(el, value)
    }
    click($('[data-testid=entrada-salvar]'))
    return until(() => !dialog())
  }
  ok('lucro form closes after save', await entryForm('#/financas?tab=lucros&novo=lucro', { Descrição: 'Site Teste Integração', Valor: '1.234,56', Categoria: 'Sites' }))
  let lucro = (await api.finance.listEntries({ kind: 'lucro' }))[0]
  ok('lucro saved from form', lucro && lucro.description === 'Site Teste Integração' && lucro.amountCents === 123456 && lucro.date === today && lucro.categoryName === 'Sites', lucro)
  ok('lucro row appears after the change event', await until(() => T.text().includes('R$ 1.234,56')))

  click($(`[data-testid=editar-${lucro.id}]`))
  let d = await until(dialog)
  ok('edit form is prefilled', field('Descrição', d).value === 'Site Teste Integração' && field('Valor', d).value === '1.234,56')
  fill(field('Valor', d), '2.000,00')
  click($('[data-testid=entrada-salvar]'))
  await until(() => !dialog())
  lucro = (await api.finance.listEntries({ kind: 'lucro' }))[0]
  ok('lucro edited', lucro.amountCents === 200000, lucro.amountCents)
  ok('edited amount shown', await until(() => T.text().includes('R$ 2.000,00')))

  click($(`[data-testid=excluir-${lucro.id}]`))
  d = await until(dialog)
  ok('delete asks first', d && d.innerText.includes('Site Teste Integração'), d && d.innerText)
  click(byText('button', 'Excluir', d))
  ok('lucro deleted', await until(async () => (await api.finance.listEntries({ kind: 'lucro' })).length === 0))

  // ---------------------------------------------------------------- despesa: add, edit, delete through the form
  await entryForm('#/financas?tab=despesas&novo=despesa', { Descrição: 'Domínio de teste', Valor: '45,90', Categoria: 'Domínio e hospedagem' })
  let despesa = (await api.finance.listEntries({ kind: 'despesa' }))[0]
  ok('despesa saved from form', despesa && despesa.amountCents === 4590 && despesa.categoryName === 'Domínio e hospedagem', despesa)
  await until(() => $(`[data-testid=editar-${despesa.id}]`))
  click($(`[data-testid=editar-${despesa.id}]`))
  d = await until(dialog)
  fill(field('Valor', d), '49,90')
  fill(field('Descrição', d), 'Domínio de teste (renovação)')
  click($('[data-testid=entrada-salvar]'))
  await until(() => !dialog())
  despesa = (await api.finance.listEntries({ kind: 'despesa' }))[0]
  ok('despesa edited', despesa.amountCents === 4990 && despesa.description === 'Domínio de teste (renovação)', despesa)
  await until(() => $(`[data-testid=excluir-${despesa.id}]`))
  click($(`[data-testid=excluir-${despesa.id}]`))
  d = await until(dialog)
  click(byText('button', 'Excluir', d))
  ok('despesa deleted', await until(async () => (await api.finance.listEntries({ kind: 'despesa' })).length === 0))

  // Kept for the totals, the relaunch and the backup (accents on purpose, for the CSV).
  await api.finance.createEntry({ kind: 'lucro', description: 'Manutenção · Padaria Pão Dourado', amountCents: 250000, date: today, categoryId: null, siteId: null, notes: 'Pagou no Pix; "à vista"' })
  await api.finance.createEntry({ kind: 'lucro', description: 'Site Clínica Sorriso', amountCents: 150000, date: `${year}-07-15`, categoryId: null, siteId: null, notes: '' })
  await api.finance.createEntry({ kind: 'despesa', description: 'Hospedagem anual', amountCents: 30000, date: today, categoryId: null, siteId: null, notes: '' })

  // ---------------------------------------------------------------- despesa fixa: add, edit, change amount mid-year, pay, delete
  await go('#/financas?tab=fixas&novo=fixa')
  d = await until(dialog)
  fill(field('Nome', d), 'Aluguel teste')
  fill(field('Valor mensal', d), '1.000,00')
  fill(field('Dia de vencimento', d), '31')
  const startPicker = d.querySelector('[role=group][aria-label="Mês inicial"]')
  for (let i = 1; i < monthNo; i++) { click(startPicker.querySelector('[aria-label="Mês anterior"]')); await wait(30) }
  click($('[data-testid=fixa-salvar]'))
  await until(() => !dialog())
  let fixed = (await api.finance.listFixed())[0]
  ok('fixed expense saved from form', fixed && fixed.name === 'Aluguel teste' && fixed.dueDay === 31 && fixed.startMonth === `${year}-01` && fixed.amounts.length === 1 && fixed.amounts[0].amountCents === 100000, fixed)

  const menu = async (name, item) => {
    const trigger = await until(() => $(`[aria-label="Ações de ${name}"]`))
    click(trigger)
    const button = await until(() => [...document.querySelectorAll('[role=menuitem]')].find((b) => b.textContent.trim() === item))
    click(button)
    return until(dialog)
  }
  d = await menu('Aluguel teste', 'Editar')
  fill(field('Nome', d), 'Aluguel da sala')
  click($('[data-testid=fixa-salvar]'))
  await until(() => !dialog())
  fixed = (await api.finance.listFixed())[0]
  ok('fixed expense edited, amount kept', fixed.name === 'Aluguel da sala' && fixed.amounts[0].amountCents === 100000, fixed)

  d = await menu('Aluguel da sala', 'Alterar valor')
  fill(field('Novo valor', d), '1.200,00')
  const fromPicker = d.querySelector('[role=group][aria-label="A partir de"]')
  for (let i = 7; i < monthNo; i++) { click(fromPicker.querySelector('[aria-label="Mês anterior"]')); await wait(30) }
  ok('amount change explains the months before', d.innerText.includes(`julho de ${year} em diante`) && d.innerText.includes('R$ 1.000,00'), d.innerText.slice(0, 300))
  click($('[data-testid=valor-salvar]'))
  await until(() => !dialog())
  fixed = (await api.finance.listFixed())[0]
  ok('amount changed from July', JSON.stringify(fixed.amounts) === JSON.stringify([{ fromMonth: `${year}-01`, amountCents: 100000 }, { fromMonth: `${year}-07`, amountCents: 120000 }]), fixed.amounts)

  const year12 = await api.finance.summary(`${year}-01`, `${year}-12`)
  ok('fixas Jan-Jun 1.000,00 and Jul-Dec 1.200,00', year12.every((m) => m.fixasCents === (Number(m.month.slice(5)) < 7 ? 100000 : 120000)), year12.map((m) => m.fixasCents))
  const sum = (key) => year12.reduce((t, m) => t + m[key], 0)
  ok('year totals by hand: lucros 4.000,00, despesas 300,00, fixas 13.200,00, saldo -9.500,00',
    sum('lucrosCents') === 400000 && sum('despesasCents') === 30000 && sum('fixasCents') === 1320000 && sum('saldoCents') === -950000,
    { lucros: sum('lucrosCents'), despesas: sum('despesasCents'), fixas: sum('fixasCents'), saldo: sum('saldoCents') })
  const feb = await api.finance.fixedOccurrences(`${year}-02`)
  ok('due day 31 falls on the last day of February', feb[0].dueDate === `${year}-02-28` && feb[0].amountCents === 100000, feb[0])

  await go('#/financas?tab=fixas')
  const paid = await until(() => $(`[data-testid=paga-${fixed.id}]`))
  click(paid)
  ok('marked paid this month', await until(async () => (await api.finance.summary(month, month))[0].fixasPagasCents === 120000))

  // A second one, only to delete it through the menu.
  await api.finance.createFixed({ name: 'Internet temporária', amountCents: 9990, dueDay: 10, categoryId: null, startMonth: month, endMonth: null, notes: '' })
  await wait(800)
  d = await menu('Internet temporária', 'Excluir')
  ok('fixed delete explains and suggests Encerrar', d.innerText.includes('Encerrar'), d.innerText)
  click(byText('button', 'Excluir de todos os meses', d))
  ok('fixed expense deleted', await until(async () => (await api.finance.listFixed()).length === 1))

  const [now] = await api.finance.summary(month, month)
  ok('this month by hand: lucros 2.500,00 - despesas 300,00 - fixas 1.200,00 = saldo 1.000,00',
    now.lucrosCents === 250000 && now.despesasCents === 30000 && now.fixasCents === 120000 && now.fixasPagasCents === 120000 && now.fixasPendentesCents === 0 && now.saldoCents === 100000, now)

  await go('#/inicio')
  ok('Início shows the month saldo R$ 1.000,00', await until(() => T.text().includes('R$ 1.000,00') && T.text().includes('R$ 2.500,00')), T.text().slice(0, 400))
  click(await until(() => byText('button', '12 meses')))
  ok('Início 12 meses shows saldo -R$ 9.500,00', await until(() => T.text().includes('-R$ 9.500,00')), T.text().slice(0, 500))
  click(byText('button', 'Este mês'))
  console.log('SNAP inicio-preto')
  await wait(800)

  // ---------------------------------------------------------------- site from a local HTML file, real preview
  await go('#/sites?novo=1')
  d = await until(dialog)
  fill(field('Nome do site', d), 'Site Teste Local')
  click(byText('button', 'Arquivo HTML', d))
  await wait(200)
  click(byText('button', 'Escolher arquivo', d))
  await until(() => d.innerText.includes('teste-site.html'))
  fill(field('Cliente', d), 'Cliente Teste')
  fill(field('WhatsApp do cliente', d), '(11) 91234-5678')
  fill(field('Valor', d), '1.500,00')
  click(byText('button', 'Concluído', d))
  ok('Concluído selected in the form', await until(() => byText('button', 'Concluído', d).getAttribute('aria-checked') === 'true'))
  await wait(150)
  click($('[data-testid=site-form-salvar]'))
  await until(() => !dialog())
  let site = (await api.sites.list())[0]
  ok('site saved with normalised number', site && site.sourceType === 'file' && site.source.endsWith('teste-site.html') && site.whatsapp === '+5511912345678' && site.priceCents === 150000 && site.progress === 'concluido', site)
  ok('capture starts in the background', site.previewState === 'capturing' || site.previewState === 'ok', site.previewState)
  site = await until(async () => { const s = (await api.sites.list())[0]; return s.previewState !== 'capturing' && s }, 40000, 300)
  ok('preview captured', site && site.previewState === 'ok' && site.previewKind === 'captura', site && { state: site.previewState, error: site.previewError })
  const size = await T.imageSize(site.previewUrl)
  ok('preview is 2880 x 1800', size[0] === 2880 && size[1] === 1800, size)
  ok('card shows the preview image', await until(() => [...document.images].some((i) => i.src.startsWith('app-media://') && i.naturalWidth === 2880)),
    { hash: location.hash, images: [...document.images].map((i) => [i.src, i.complete, i.naturalWidth]), card: $('.gs-card, [class*=gs-card]')?.innerText.slice(0, 200) })

  // ---------------------------------------------------------------- WhatsApp: correct link, nothing marked without a click
  const openWhatsApp = async () => {
    click(await until(() => $(`[data-testid=site-${site.id}-whatsapp]`)))
    const w = await until(dialog)
    const text = w.querySelector('textarea').value
    click($('[data-testid=abrir-whatsapp]'))
    await until(() => dialog() && dialog().innerText.includes('Marcar como mensagem enviada'))
    return text
  }
  const message = await openWhatsApp()
  console.log(`WHATSAPP MESSAGE ${JSON.stringify(message)}`)
  ok('message filled from the template', message.includes('Cliente Teste') && message.includes('Site Teste Local') && message.includes('R$ 1.500,00') && !/\{(cliente|site|valor|link)\}/.test(message), message)
  click(byText('button', 'Agora não', dialog()))
  await wait(600)
  site = (await api.sites.list())[0]
  ok('"Agora não" leaves the status alone', site.contactStatus === null && (await api.sites.history(site.id)).length === 0, site.contactStatus)
  await openWhatsApp()
  click($('[data-testid=marcar-enviada]'))
  ok('"Sim, marcar" sets mensagem enviada', await until(async () => (await api.sites.list())[0].contactStatus === 'mensagem enviada'))

  // ---------------------------------------------------------------- statuses from the detail view, with history
  await go(`#/sites?site=${site.id}`)
  const picker = await until(() => [...document.querySelectorAll('[role=group][aria-label="Status de contato"]')].pop())
  const pick = async (label, expected) => {
    await press(() => (label === null ? byText('button', 'Limpar status', picker) : byText('button', label, picker)))
    return until(async () => (await api.sites.list())[0].contactStatus === expected)
  }
  ok('set proposta negada', await pick('proposta negada', 'proposta negada'))
  ok('clear status', await pick(null, null))
  ok('set mensagem enviada again', await pick('mensagem enviada', 'mensagem enviada'))
  const history = (await api.sites.history(site.id)).map((e) => e.status)
  ok('history newest first', JSON.stringify(history) === JSON.stringify(['mensagem enviada', null, 'proposta negada', 'mensagem enviada']), history)
  const historyText = () => { const t = dialog().innerText; return t.slice(t.indexOf('HISTÓRICO')) }
  const shown = await until(() => (historyText().match(/mensagem enviada|proposta negada|status removido/g) || []).length === 4 && historyText())
  ok('drawer refreshes the history, exact labels, newest first', shown && /mensagem enviada[\s\S]*status removido[\s\S]*proposta negada[\s\S]*mensagem enviada/.test(shown), historyText())
  console.log('SNAP site-detalhe')
  await wait(800)
  await go('#/sites')
  ok('card shows the lowercase label', await until(() => [...document.querySelectorAll('.gd-status')].some((e) => e.textContent.trim() === 'mensagem enviada')))

  // ---------------------------------------------------------------- background: Preto, Branco, Imagem
  await go('#/config')
  const bgIs = (mode, color) => until(() => document.documentElement.dataset.bg === mode && getComputedStyle(document.documentElement).backgroundColor === color)
  await press(() => $('[data-testid=cfg-fundo-branco]'))
  ok('Branco: html is #FFFFFF and tokens are claro', await bgIs('branco', 'rgb(255, 255, 255)') && $('.gd-app').dataset.theme === 'claro')
  console.log('SNAP fundo-branco')
  await wait(900)
  await press(() => $('[data-testid=cfg-fundo-preto]'))
  ok('Preto: html is #000000 and tokens are escuro', await bgIs('preto', 'rgb(0, 0, 0)') && $('.gd-app').dataset.theme === 'escuro',
    { bg: document.documentElement.dataset.bg, color: getComputedStyle(document.documentElement).backgroundColor, theme: $('.gd-app').dataset.theme, mode: (await api.settings.get()).background.mode })
  console.log('SNAP fundo-preto')
  await wait(900)
  await press(() => $('[data-testid=cfg-fundo-imagem]'))
  ok('Imagem: chosen image is shown', await until(() => document.documentElement.dataset.bg === 'imagem' && $('.gd-bg img') && $('.gd-bg img').naturalWidth > 0, 15000))
  const settings = await api.settings.get()
  ok('Imagem saved with a computed tone', settings.background.mode === 'imagem' && settings.background.imageUrl !== null, settings.background)
  console.log('SNAP fundo-imagem')
  await wait(900)

  // ---------------------------------------------------------------- CSV and backup
  await go('#/financas?tab=lucros')
  click(await until(() => byText('button', 'Todos os meses')))
  await wait(500)
  click(await until(() => byText('button', 'Exportar CSV')))
  ok('CSV export reports the saved file', await until(() => T.text().includes('lucros') && T.text().includes('.csv'), 5000))
  await go('#/config')
  click(await until(() => $('[data-testid=cfg-exportar]')))
  ok('backup export reports the saved file', await until(() => T.text().includes('backup-teste.zip'), 8000))
  sessionStorage.setItem('flows-1', 'done')
})
