import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { EntryInput, FixedExpenseInput, SiteInput } from '@shared/contract'
import { dataPaths } from '../../src/main/core/paths'
import { Store } from '../../src/main/core/store'

/** A Store on a temp data folder with a controllable clock. Call cleanup() in afterEach. */
export function makeStore(start = new Date(2026, 11, 1, 10, 0, 0)) {
  const dir = mkdtempSync(join(tmpdir(), 'painel-test-'))
  let clock = start
  const store = new Store(dataPaths(dir), () => clock)
  return {
    store,
    dir,
    get core() { return store.core },
    setNow(d: Date) { clock = d },
    /** Moves the clock forward by `minutes` (default 1), so created_at values differ. */
    tick(minutes = 1) { clock = new Date(clock.getTime() + minutes * 60_000) },
    cleanup() {
      try { store.close() } catch { /* already closed */ }
      rmSync(dir, { recursive: true, force: true })
    },
  }
}

export const entry = (over: Partial<EntryInput> = {}): EntryInput => ({
  kind: 'lucro',
  description: 'Site da padaria',
  amountCents: 150000,
  date: '2026-12-01',
  categoryId: null,
  siteId: null,
  notes: '',
  ...over,
})

export const fixedInput = (over: Partial<FixedExpenseInput> = {}): FixedExpenseInput => ({
  name: 'Internet',
  amountCents: 10000,
  dueDay: 10,
  categoryId: null,
  startMonth: '2026-01',
  endMonth: null,
  notes: '',
  ...over,
})

export const siteInput = (over: Partial<SiteInput> = {}): SiteInput => ({
  name: 'Padaria Pão Quente',
  sourceType: 'url',
  source: '',
  clientName: 'Maria Souza',
  whatsapp: '(11) 91234-5678',
  priceCents: 150000,
  deliveryDate: null,
  notes: '',
  progress: 'em_desenvolvimento',
  ...over,
})
