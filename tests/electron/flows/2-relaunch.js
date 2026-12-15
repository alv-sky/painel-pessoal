// Run 2 (same data folder after closing) and run 3 (data restored from the backup): everything from run 1 is still there.
// In run 3 the first load is an empty folder: the scenario restores the backup, main reloads the window, and the
// scenario runs again on the restored data.
T.run(async () => {
  const { ok, until, $, go } = T
  const api = window.api
  const month = T.month()
  const year = month.slice(0, 4)

  if ((await api.sites.list()).length === 0) {
    T.ok('empty folder before the restore', (await api.finance.listEntries({})).length === 0)
    await go('#/config')
    $('[data-testid=cfg-restaurar]').click()
    await T.wait(20000) // main reloads the window after the restore; this run never gets here when it works
    T.ok('window reloaded after restore', false)
    return
  }

  const entries = await api.finance.listEntries({})
  ok('3 entries kept', entries.length === 3 && entries.some((e) => e.description === 'Manutenção · Padaria Pão Dourado' && e.amountCents === 250000 && e.notes === 'Pagou no Pix; "à vista"'), entries.map((e) => [e.description, e.amountCents]))
  const fixed = await api.finance.listFixed()
  ok('fixed expense with its amount change kept', fixed.length === 1 && fixed[0].name === 'Aluguel da sala' && fixed[0].amounts.length === 2 && fixed[0].amounts[1].fromMonth === `${year}-07`, fixed)
  const [now] = await api.finance.summary(month, month)
  ok('totals unchanged: saldo 1.000,00, fixa paga', now.saldoCents === 100000 && now.fixasPagasCents === 120000, now)
  const year12 = await api.finance.summary(`${year}-01`, `${year}-12`)
  ok('year saldo still -9.500,00', year12.reduce((t, m) => t + m.saldoCents, 0) === -950000)

  const [site] = await api.sites.list()
  ok('site and status kept', site && site.name === 'Site Teste Local' && site.contactStatus === 'mensagem enviada' && site.whatsapp === '+5511912345678', site)
  const history = (await api.sites.history(site.id)).map((e) => e.status)
  ok('status history kept', JSON.stringify(history) === JSON.stringify(['mensagem enviada', null, 'proposta negada', 'mensagem enviada']), history)
  ok('preview image kept and loads at 2880 x 1800', site.previewState === 'ok' && JSON.stringify(await T.imageSize(site.previewUrl)) === '[2880,1800]')

  const settings = await api.settings.get()
  ok('background Imagem kept', settings.background.mode === 'imagem' && settings.background.imageUrl !== null, settings.background)
  ok('background image is shown', await until(() => document.documentElement.dataset.bg === 'imagem' && $('.gd-bg img') && $('.gd-bg img').complete && $('.gd-bg img').naturalWidth > 0))
  await go('#/sites')
  ok('site card shows its preview', await until(() => [...document.images].some((i) => i.src.startsWith('app-media://local/previews/') && i.complete && i.naturalWidth === 2880)))
  console.log('SNAP depois')
  await T.wait(900)
})
