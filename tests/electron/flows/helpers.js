// Helpers for the end-to-end scenarios. Runs inside the app page (see flows.vite.config.ts). Never shipped.
window.T = {
  ok(name, cond, extra) {
    console.log(`${cond ? 'OK' : 'FAIL'} ${name}${extra === undefined ? '' : ` :: ${typeof extra === 'string' ? extra : JSON.stringify(extra)}`}`)
    return cond
  },
  wait: (ms) => new Promise((r) => setTimeout(r, ms)),
  async until(fn, ms = 10000, step = 100) {
    const start = Date.now()
    while (Date.now() - start < ms) {
      try { const v = await fn(); if (v) return v } catch { /* keep waiting */ }
      await T.wait(step)
    }
    return null
  },
  $: (s, root = document) => root.querySelector(s),
  $$: (s, root = document) => [...root.querySelectorAll(s)],
  byText: (selector, text, root = document) => T.$$(selector, root).find((e) => e.textContent.trim() === text),
  async go(hash) { location.hash = hash; await T.wait(1000) },
  /** The control wired to a Field label. */
  field(label, root = document) {
    const l = T.$$('label.gd-label', root).find((e) => e.textContent.replace('*', '').trim() === label)
    return l ? document.getElementById(l.htmlFor) : null
  },
  /** Sets a React-controlled value the way typing does. */
  fill(el, value) {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value)
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
  },
  click(el) { if (!el) throw new Error('nothing to click'); el.click() },
  /** Waits until the element exists and is enabled (controls are disabled while a save runs), then clicks it. */
  async press(find) {
    const el = await T.until(() => { const e = find(); return e && !e.disabled && e.getAttribute('aria-disabled') !== 'true' && e })
    T.click(el)
    await T.wait(50)
  },
  dialog: () => T.$$('[role=dialog]').pop() ?? null,
  text: () => document.body.innerText,
  async imageSize(url) {
    const img = new Image()
    img.src = url
    await img.decode()
    return [img.naturalWidth, img.naturalHeight]
  },
  month(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` },
  today(d = new Date()) { return `${T.month(d)}-${String(d.getDate()).padStart(2, '0')}` },
  async run(steps) {
    try { await T.until(() => T.$('.gd-app')); await steps() } catch (err) { T.ok('scenario threw', false, String(err && err.stack || err)) }
    console.log('HARNESS DONE')
  },
}
