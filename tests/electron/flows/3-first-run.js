// First run on an empty data folder: nothing invented, and every section shows a useful empty state.
T.run(async () => {
  const { ok, go, wait, $ } = T
  const api = window.api
  const [entries, fixed, sites, activity] = await Promise.all([api.finance.listEntries({}), api.finance.listFixed(), api.sites.list(), api.data.recentActivity(20)])
  ok('no data on first run', entries.length + fixed.length + sites.length + activity.length === 0)
  const categories = await api.categories.list()
  ok('only the default categories', categories.length === 11, categories.map((c) => `${c.kind}:${c.name}`))
  const routes = [['inicio', '#/inicio'], ['lucros', '#/financas?tab=lucros'], ['despesas', '#/financas?tab=despesas'], ['fixas', '#/financas?tab=fixas'], ['sites', '#/sites'], ['config', '#/config']]
  for (const [name, hash] of routes) {
    await go(hash)
    await wait(600)
    console.log(`TEXT ${name} ${JSON.stringify($('.gd-stage').innerText.slice(0, 600))}`)
    console.log(`SNAP vazio-${name}`)
    await wait(900)
  }
  $('.gd-stage-scroll').scrollTo(0, 99999)
  await wait(500)
  console.log('SNAP vazio-config-fim')
  await wait(900)
})
