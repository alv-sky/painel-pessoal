// End-to-end run of the real app (npm run test:flows). Everything happens in a new temp folder; nothing real is touched.
// 1. empty folder: finance, sites, statuses, WhatsApp, background, CSV and backup through the UI (1-flows.js)
// 2. same folder again: everything persisted (2-relaunch.js)
// 3. another empty folder: restore the backup from run 1, then the same checks (2-relaunch.js)
// 4. another empty folder: first-run empty states (3-first-run.js)
// 5. run 1's folder with the background image file deleted: fallback to Preto, a refused restore, the fixas filter and
//    CSV, WhatsApp on a site in development, proposta aceita and its Lucro (4-extras.js)
// 6. a copy of run 3's folder whose database header is damaged: the startup recovery restores the backup, then the
//    run 2 checks (2-relaunch.js)
// 7. a new folder: closing the window during a capture that never ends must end the app at once (5-close.js)
// Then checks the CSV bytes, the backup zip and the safety copy. Window snapshots are kept in the temp folder.
import { execSync, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, openSync, closeSync, readdirSync, readFileSync, rmSync, writeFileSync, writeSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../../..')
const electron = join(root, 'node_modules/electron/dist/electron.exe')
const work = mkdtempSync(join(tmpdir(), 'painel-flows-'))
const p = (...parts) => join(work, ...parts).replace(/\\/g, '/')
for (const dir of ['dados', 'restaurado', 'vazio', 'fechar', 'fix', 'saida']) mkdirSync(p(dir))
console.log('work folder:', work)

execSync('npx electron-vite build -c tests/electron/flows.vite.config.ts', { cwd: root, stdio: 'ignore' })

// Fixtures: a local page to capture and a 1920 x 1080 PNG (dark gradient) to use as background.
writeFileSync(p('fix/teste-site.html'), '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Teste</title><body style="margin:0;font:48px Segoe UI;background:#eef6fb;color:#0f2a3d;display:grid;place-items:center;height:100vh">Clínica de teste</body></html>')
function png(width, height) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
  const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(body)); return Buffer.concat([len, body, c]) }
  const raw = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0
    for (let x = 0; x < width; x++) {
      const i = y * (width * 3 + 1) + 1 + x * 3
      raw[i] = 20 + (60 * x) / width; raw[i + 1] = 30 + (40 * y) / height; raw[i + 2] = 70 + (90 * (x + y)) / (width + height)
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
writeFileSync(p('fix/fundo.png'), png(1920, 1080))
writeFileSync(p('fix/nao-e-backup.zip'), 'Isto não é um backup.')

writeFileSync(p('harness1.json'), JSON.stringify({
  open: { 'Escolher arquivo HTML': [p('fix/teste-site.html')], 'Escolher imagem de fundo': [p('fix/fundo.png')] },
  save: { 'Exportar CSV': [p('saida/lucros-teste.csv')], 'Salvar backup': [p('saida/backup-teste.zip')] },
  confirm: 0,
}))
writeFileSync(p('harness2.json'), JSON.stringify({ open: { 'Restaurar backup': [p('saida/backup-teste.zip')] }, save: {}, confirm: 0 }))
// Run 5 answers any confirmation with Cancelar: the refused restore must never get that far.
writeFileSync(p('harness5.json'), JSON.stringify({ open: { 'Restaurar backup': [p('fix/nao-e-backup.zip')] }, save: { 'Exportar CSV': [p('saida/fixas-teste.csv')] }, confirm: 1 }))

const scenario = (scripts) => [join(here, 'helpers.js'), ...[scripts].flat().map((s) => resolve(here, s))].join(',')
let failures = 0
function launch(label, dataDir, harness, scripts) {
  const r = spawnSync(electron, [join(root, 'out-flows/main/harness.js')], {
    env: { ...process.env, PAINEL_DATA_DIR: dataDir, PAINEL_HARNESS: harness, PAINEL_SCENARIO: scenario(scripts) },
    encoding: 'utf8', timeout: 170_000,
  })
  const out = `${r.stdout}\n${r.stderr}`
  writeFileSync(p(`${label}.log`), out)
  return { r, out }
}
function run(label, dataDir, harness, script) {
  const { r, out } = launch(label, dataDir, harness, script)
  const lines = out.split(/\r?\n/)
  const ok = lines.filter((l) => l.startsWith('[page] OK')).length
  const bad = lines.filter((l) => /^\[page\] (FAIL|\[error\]|\[warning\])|scenario error|ERROR BOX/.test(l))
  const done = lines.some((l) => l === '[page] HARNESS DONE')
  failures += bad.length + (done && r.status === 0 ? 0 : 1)
  console.log(`${label}: ${ok} OK, ${bad.length} FAIL${done ? '' : ', did not finish'}${r.status === 0 ? '' : `, exit ${r.status}`}`)
  for (const l of bad) console.log('  ', l.slice(0, 400))
}
const check = (name, cond) => { if (!cond) failures++; console.log(`${cond ? 'OK' : 'FAIL'} ${name}`) }

run('1-fluxos', p('dados'), p('harness1.json'), '1-flows.js')
run('2-reabrir', p('dados'), p('harness2.json'), '2-relaunch.js')
run('3-restaurar', p('restaurado'), p('harness2.json'), '2-relaunch.js')
run('4-primeiro-uso', p('vazio'), p('harness2.json'), '3-first-run.js')
const bgDir = p('dados/media/bg')
const bgFiles = existsSync(bgDir) ? readdirSync(bgDir) : []
check('run 1 copied the background image into media/bg', bgFiles.length > 0)
for (const f of bgFiles) rmSync(join(bgDir, f))
run('5-extras', p('dados'), p('harness5.json'), '4-extras.js')

// Run 6: damage the database header of a copy of run 3's folder; the recovery dialog (answered "Restaurar um backup…")
// restores the backup from run 1 and the app opens on it.
cpSync(p('restaurado'), p('danificado'), { recursive: true })
const damaged = Buffer.from('DANIFICADO DE PROPOSITO PELO TESTE')
const fd = openSync(p('danificado/painel.db'), 'r+')
writeSync(fd, damaged, 0, damaged.length, 0)
closeSync(fd)
run('6-recuperar', p('danificado'), p('harness2.json'), '2-relaunch.js')
const log6 = readFileSync(p('6-recuperar.log'), 'utf8')
check('a damaged database at startup offers the recovery choices', log6.includes('Restaurar um backup') && log6.includes('Começar com dados vazios'))
const kept = readdirSync(p('danificado/copias-de-seguranca')).filter((f) => f.startsWith('dados-danificados-'))
check('the damaged database is kept unchanged in dados-danificados-<when>', kept.length === 1 && readFileSync(p('danificado/copias-de-seguranca', kept[0], 'painel.db')).subarray(0, damaged.length).equals(damaged))

// Run 7: an address that never answers keeps a capture running; closing the window must still end the app at once.
const slow = createServer(() => { /* never answers */ })
await new Promise((ok) => slow.listen(0, '127.0.0.1', ok))
writeFileSync(p('fix/lenta.js'), `window.FLOWS_SLOW_URL = ${JSON.stringify(`http://127.0.0.1:${slow.address().port}/`)}`)
const { r: r7, out: out7 } = launch('7-fechar', p('fechar'), p('harness2.json'), [p('fix/lenta.js'), '5-close.js'])
const ended = Date.now()
slow.close()
const closedAt = Number(/\[page\] CLOSING (\d+)/.exec(out7)?.[1] ?? NaN)
// The scenario is still waiting when its window closes, so "Render frame was disposed" is expected here.
const bad7 = out7.split(/\r?\n/).filter((l) => /^\[page\] (FAIL|\[error\]|\[warning\])|scenario error|ERROR BOX|\[harness\] TIMEOUT/.test(l) && !/scenario error Render frame was disposed/.test(l))
failures += bad7.length
console.log(`7-fechar: ${out7.split(/\r?\n/).filter((l) => l.startsWith('[page] OK')).length} OK, ${bad7.length} FAIL, exit ${r7.status}`)
for (const l of bad7) console.log('  ', l.slice(0, 400))
check('closing the window during a capture ends the app at once (exit 0, under 10 s)', r7.status === 0 && ended - closedAt < 10_000)
console.log(`   closed -> process ended: ${ended - closedAt} ms`)

const csv = readFileSync(p('saida/lucros-teste.csv'))
const text = csv.toString('utf8')
check('CSV starts with the UTF-8 BOM', csv[0] === 0xef && csv[1] === 0xbb && csv[2] === 0xbf)
check('CSV uses ; and CRLF, comma decimals and accents', text.includes('"Data";"Descrição"') && text.includes('\r\n') && text.includes('"2500,00"') && text.includes('Manutenção · Padaria Pão Dourado'))
check('CSV escapes quotes inside a note', text.includes('"Pagou no Pix; ""à vista"""'))
const log1 = readFileSync(p('1-fluxos.log'), 'utf8')
check('WhatsApp opened wa.me with the normalised number and the message', /openExternal https:\/\/wa\.me\/5511912345678\?text=Ol%C3%A1%2C%20Cliente%20Teste!/.test(log1))
check('a safety copy was written before the restore', readdirSync(p('restaurado/copias-de-seguranca')).some((f) => /^antes-de-restaurar-.*\.zip$/.test(f)))
const fixas = existsSync(p('saida/fixas-teste.csv')) ? readFileSync(p('saida/fixas-teste.csv'), 'utf8') : ''
check('fixas CSV has only what the filter shows', fixas.includes('Aluguel da sala') && !fixas.includes('Internet fibra'))
const log5 = readFileSync(p('5-extras.log'), 'utf8')
check('the refused restore asked nothing and saved no safety copy', !log5.includes('message box') && (!existsSync(p('dados/copias-de-seguranca')) || readdirSync(p('dados/copias-de-seguranca')).length === 0))
check('nothing was opened externally in run 5', !log5.includes('openExternal'))
console.log(failures === 0 ? 'ALL FLOWS PASSED' : `${failures} PROBLEM(S)`)
process.exit(failures === 0 ? 0 : 1)
