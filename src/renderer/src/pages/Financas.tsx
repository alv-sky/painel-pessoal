import { useEffect, useRef, useState } from 'react'
import type { FixedExpense, YearMonth } from '@shared/contract'
import { monthOf } from '@shared/dates'
import { PageHeader, MonthPicker, TabPanel, Tabs } from '@/ui'
import { useRoute, useToday } from '@/lib'
import { EntriesTab } from '@/features/financas/EntriesTab'
import { FixedTab } from '@/features/financas/FixedTab'
import { SummaryStrip } from '@/features/financas/SummaryStrip'
import { NOVO_TAB, parseId, parseTab, type FinanceTab } from '@/features/financas/common'
import '@/features/financas/financas.css'

const TABS_ID = 'financas'
const TAB_ITEMS = [
  { value: 'lucros', label: 'Lucros' },
  { value: 'despesas', label: 'Despesas' },
  { value: 'fixas', label: 'Despesas fixas' },
] as const

/** The month closest to `month` in which the fixed expense counts. */
function monthWithin(fixed: FixedExpense, month: YearMonth): YearMonth {
  if (month < fixed.startMonth) return fixed.startMonth
  if (fixed.endMonth && month > fixed.endMonth) return fixed.endMonth
  return month
}

export default function Financas() {
  const { params, setParam, clearParam } = useRoute()
  const tab = parseTab(params.tab)
  const highlightId = parseId(params.id)
  const thisMonth = monthOf(useToday())
  const [month, setMonth] = useState<YearMonth>(thisMonth)

  // When the month turns while the app is open, a page that was showing the current month moves on with it.
  const followed = useRef(thisMonth)
  useEffect(() => {
    if (followed.current === thisMonth) return
    const before = followed.current
    followed.current = thisMonth
    setMonth((shown) => (shown === before ? thisMonth : shown))
  }, [thisMonth])

  // ?novo=lucro|despesa|fixa asks for a create dialog: show its tab first, the tab opens the dialog.
  const novo = params.novo
  useEffect(() => {
    if (!novo) return
    const target = NOVO_TAB[novo]
    if (!target) clearParam('novo')
    else if (target !== tab) setParam('tab', target)
  }, [novo, tab, setParam, clearParam])

  // ?id=<id> may name a record from another month: jump to its month.
  useEffect(() => {
    if (highlightId === null) return
    let cancelled = false
    const lookup = tab === 'fixas'
      ? window.api.finance.listFixed().then((all) => {
          const fixed = all.find((item) => item.id === highlightId)
          return fixed ? (current: YearMonth) => monthWithin(fixed, current) : null
        })
      : window.api.finance.listEntries({ kind: tab === 'lucros' ? 'lucro' : 'despesa' }).then((all) => {
          const entry = all.find((item) => item.id === highlightId)
          return entry ? () => monthOf(entry.date) : null
        })
    lookup.then((move) => { if (!cancelled && move) setMonth(move) }, () => undefined)
    return () => { cancelled = true }
  }, [tab, highlightId])

  const forgetHighlight = () => { if (params.id) clearParam('id') }
  const selectTab = (next: FinanceTab) => { setParam('tab', next); forgetHighlight() }
  const selectMonth = (next: YearMonth) => { setMonth(next); forgetHighlight() }

  return (
    <div className="gd-page">
      <PageHeader
        title="Finanças"
        subtitle="O que entra, o que sai e o que vence em cada mês."
        actions={<MonthPicker value={month} onChange={selectMonth} label="Mês das finanças" />}
      />
      <SummaryStrip month={month} />
      <Tabs id={TABS_ID} label="Seções de finanças" value={tab} onChange={selectTab} tabs={TAB_ITEMS} />
      <TabPanel tabsId={TABS_ID} value={tab}>
        {tab === 'lucros' ? <EntriesTab key="lucro" kind="lucro" month={month} highlightId={highlightId} /> : null}
        {tab === 'despesas' ? <EntriesTab key="despesa" kind="despesa" month={month} highlightId={highlightId} /> : null}
        {tab === 'fixas' ? <FixedTab month={month} highlightId={highlightId} /> : null}
      </TabPanel>
    </div>
  )
}
