import { useEffect, useState } from 'react'
import type { Category, CategoryKind, EntryKind, YearMonth } from '@shared/contract'
import { formatMonthBR } from '@shared/dates'
import { useData, type DataState } from '@/lib'

export const TABS = ['lucros', 'despesas', 'fixas'] as const
export type FinanceTab = (typeof TABS)[number]

export function parseTab(value: string | undefined): FinanceTab {
  return (TABS as readonly string[]).includes(value ?? '') ? (value as FinanceTab) : 'lucros'
}

/** ?novo=lucro|despesa|fixa decides which tab hosts the create dialog. */
export const NOVO_TAB: Readonly<Record<string, FinanceTab>> = { lucro: 'lucros', despesa: 'despesas', fixa: 'fixas' }

export function parseId(value: string | undefined): number | null {
  const id = Number(value)
  return value !== undefined && Number.isInteger(id) && id > 0 ? id : null
}

export const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
/** "Dezembro de 2026". */
export const monthTitle = (month: YearMonth) => cap(formatMonthBR(month))

export interface EntryCopy {
  csvType: 'lucros' | 'despesas'
  /** The plural with its article: "os lucros", "as despesas". */
  thePlural: string
  /** Title of the list when it shows every month. */
  allTitle: string
  newLabel: string
  editTitle: string
  saved: string
  deleted: string
  deleteTitle: string
  firstRunTitle: string
  firstRunText: string
  monthEmptyTitle: (month: YearMonth) => string
}

export const ENTRY_COPY: Record<EntryKind, EntryCopy> = {
  lucro: {
    csvType: 'lucros',
    thePlural: 'os lucros',
    allTitle: 'Todos os lucros',
    newLabel: 'Novo lucro',
    editTitle: 'Editar lucro',
    saved: 'Lucro salvo.',
    deleted: 'Lucro excluído.',
    deleteTitle: 'Excluir este lucro?',
    firstRunTitle: 'Nenhum lucro registrado',
    firstRunText: 'Aqui ficam os pagamentos que você recebe pelos sites e serviços. Registre o primeiro para o saldo do mês começar a se mexer.',
    monthEmptyTitle: (month) => `Nenhum lucro em ${formatMonthBR(month)}`,
  },
  despesa: {
    csvType: 'despesas',
    thePlural: 'as despesas',
    allTitle: 'Todas as despesas',
    newLabel: 'Nova despesa',
    editTitle: 'Editar despesa',
    saved: 'Despesa salva.',
    deleted: 'Despesa excluída.',
    deleteTitle: 'Excluir esta despesa?',
    firstRunTitle: 'Nenhuma despesa registrada',
    firstRunText: 'Anote aqui os gastos avulsos, como domínio, hospedagem ou ferramentas. Eles entram no saldo do mês.',
    monthEmptyTitle: (month) => `Nenhuma despesa em ${formatMonthBR(month)}`,
  },
}

/** Categories of one kind, kept fresh when they are created, renamed or removed. */
export function useCategories(kind: CategoryKind): DataState<Category[]> {
  return useData(() => window.api.categories.list(kind), [kind], ['categories'])
}

/** The value after it stopped changing for `delay` ms (search boxes). */
export function useDebounced<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])
  return debounced
}

/** After a failed validation, moves the focus to the first field marked invalid. */
export function focusFirstInvalid(form: HTMLElement | null): void {
  requestAnimationFrame(() => form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
}

/** Scrolls the row of ?id=<id> into view once its element exists. `trigger` is the loaded list: a new list means the row may exist now. */
export function useScrollToRow(elementId: string | null, trigger: unknown): void {
  const [done, setDone] = useState<string | null>(null)
  useEffect(() => {
    if (!elementId || !trigger || done === elementId) return
    const element = document.getElementById(elementId)
    if (!element) return
    element.scrollIntoView({ block: 'center' })
    setDone(elementId)
  }, [elementId, trigger, done])
}
