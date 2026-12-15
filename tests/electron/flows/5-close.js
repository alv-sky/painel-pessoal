// Run 7: closing the window while a preview capture still runs must end the app at once, although the hidden
// capture window is still open. The caller serves an address that never answers (window.FLOWS_SLOW_URL, set by a
// small script it writes) and checks how fast the app exits.
T.run(async () => {
  const { ok, until } = T
  const api = window.api
  const site = await api.sites.create({ name: 'Site que não responde', sourceType: 'url', source: window.FLOWS_SLOW_URL, clientName: '', whatsapp: '', priceCents: null, deliveryDate: null, notes: '', progress: 'em_desenvolvimento' })
  const capturing = await until(async () => (await api.sites.list()).find((s) => s.id === site.id).previewState === 'capturing', 5000)
  ok('the capture of the address that never answers is running', !!capturing, window.FLOWS_SLOW_URL)
  console.log(`CLOSING ${Date.now()}`)
  window.close()
  await new Promise(() => {}) // never logs HARNESS DONE: the app has to end by itself
})
