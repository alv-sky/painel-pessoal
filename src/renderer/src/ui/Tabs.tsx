import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cx } from './cx'

export interface TabItem<T extends string> {
  value: T
  label: ReactNode
  /** Small number shown after the label. */
  count?: number
}

export interface TabsProps<T extends string> {
  /** A stable id (for example "financas"). TabPanel uses the same id to link itself to the tab. */
  id: string
  value: T
  onChange: (value: T) => void
  tabs: ReadonlyArray<TabItem<T>>
  /** Accessible name of the tab list (not shown). */
  label: string
  className?: string
}

const tabDomId = (id: string, value: string) => `${id}-tab-${value}`
const panelDomId = (id: string, value: string) => `${id}-panel-${value}`

/** Underlined tabs (WAI-ARIA tablist). Arrow keys move and select. Render the content in a <TabPanel>. */
export function Tabs<T extends string>({ id, value, onChange, tabs, label, className }: TabsProps<T>) {
  const list = useRef<HTMLDivElement>(null)

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = tabs.findIndex((tab) => tab.value === value)
    let next: TabItem<T> | undefined
    if (event.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length]
    else if (event.key === 'ArrowLeft') next = tabs[(index - 1 + tabs.length) % tabs.length]
    else if (event.key === 'Home') next = tabs[0]
    else if (event.key === 'End') next = tabs[tabs.length - 1]
    if (!next) return
    event.preventDefault()
    onChange(next.value)
    const target = tabDomId(id, next.value)
    requestAnimationFrame(() => document.getElementById(target)?.focus())
  }

  return (
    <div ref={list} className={cx('gd-tabs', className)} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((tab) => {
        const selected = tab.value === value
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            id={tabDomId(id, tab.value)}
            className="gd-tab"
            aria-selected={selected}
            aria-controls={panelDomId(id, tab.value)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.value)}
          >
            {tab.label}
            {tab.count !== undefined ? <span className="gd-tab-count">{tab.count}</span> : null}
          </button>
        )
      })}
    </div>
  )
}

/** Wraps the content of the selected tab. Render it only for the active value. */
export function TabPanel({ tabsId, value, children, className }: { tabsId: string; value: string; children: ReactNode; className?: string }) {
  return (
    <div role="tabpanel" id={panelDomId(tabsId, value)} aria-labelledby={tabDomId(tabsId, value)} className={className} tabIndex={-1}>
      {children}
    </div>
  )
}
