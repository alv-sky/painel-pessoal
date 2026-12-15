import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import type { FixedExpense, FixedFilter, YearMonth } from '@shared/contract'
import { Button, ConfirmDialog, Select, TextInput } from '@/ui'
import { useData, useRoute, useToast } from '@/lib'
import { AmountChangeModal } from './AmountChangeModal'
import { useCategories, useDebounced } from './common'
import { EndFixedModal } from './EndFixedModal'
import { FixedDefinitionsCard } from './FixedDefinitionsCard'
import { FixedFormModal } from './FixedFormModal'
import { FixedOccurrencesCard } from './FixedOccurrencesCard'

interface FixedTabProps {
  month: YearMonth
  highlightId: number | null
}

/** Despesas fixas: what is due in the month, plus the definitions behind it. */
export function FixedTab({ month, highlightId }: FixedTabProps) {
  const toast = useToast()
  const { params, clearParam } = useRoute()
  const categories = useCategories('fixa')

  // Text and category filter, applied by main to the month's occurrences, the Cadastro list and the CSV.
  const [text, setText] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const query = useDebounced(text.trim())
  const filter = useMemo<FixedFilter>(() => ({
    ...(categoryId ? { categoryId: Number(categoryId) } : {}),
    ...(query ? { text: query } : {}),
  }), [categoryId, query])
  const filtered = query !== '' || categoryId !== ''
  const clearFilters = () => { setText(''); setCategoryId('') }
  const definitions = useData(() => window.api.finance.listFixed(filter), [filter], ['finance', 'categories'])

  // A category chosen as filter that no longer exists would hide everything.
  useEffect(() => {
    if (categoryId && categories.data && !categories.data.some((c) => String(c.id) === categoryId)) setCategoryId('')
  }, [categories.data, categoryId])

  const [form, setForm] = useState<{ fixed: FixedExpense | null } | null>(null)
  const [amountFor, setAmountFor] = useState<FixedExpense | null>(null)
  const [endFor, setEndFor] = useState<FixedExpense | null>(null)
  const [toDelete, setToDelete] = useState<FixedExpense | null>(null)

  // ?novo=fixa: open the create dialog, then clear the parameter so it can be asked for again.
  const novo = params.novo
  useEffect(() => {
    if (novo !== 'fixa') return
    setForm({ fixed: null })
    clearParam('novo')
  }, [novo, clearParam])

  const confirmDelete = async () => {
    if (!toDelete) return
    await window.api.finance.deleteFixed(toDelete.id)
    toast.success('Despesa fixa excluída.')
    definitions.reload()
  }

  return (
    <div className="gd-page">
      <FixedOccurrencesCard
        month={month}
        highlightId={highlightId}
        hasDefinitions={(definitions.data?.length ?? 0) > 0}
        filter={filter}
        filtered={filtered}
        onClearFilters={clearFilters}
        onNew={() => setForm({ fixed: null })}
        toolbar={
          <div className="fin-toolbar">
            <TextInput
              className="fin-search"
              type="search"
              value={text}
              placeholder="Buscar por nome, observação, categoria…"
              aria-label="Buscar despesas fixas"
              prefix={<Search aria-hidden="true" style={{ inlineSize: 15, blockSize: 15 }} />}
              onChange={(event) => setText(event.target.value)}
            />
            <Select
              className="fin-cat"
              aria-label="Filtrar despesas fixas por categoria"
              value={categoryId}
              onChange={setCategoryId}
              options={[{ value: '', label: 'Todas as categorias' }, ...(categories.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))]}
            />
            {text.trim() !== '' || categoryId !== '' ? <Button variant="ghost" size="sm" onClick={clearFilters}>Limpar filtros</Button> : null}
          </div>
        }
      />
      <FixedDefinitionsCard
        definitions={definitions}
        filtered={filtered}
        highlightId={highlightId}
        onEdit={(fixed) => setForm({ fixed })}
        onChangeAmount={setAmountFor}
        onEnd={setEndFor}
        onDelete={setToDelete}
      />

      <FixedFormModal open={form !== null} fixed={form?.fixed ?? null} month={month} categories={categories.data ?? []} onClose={() => setForm(null)} />
      <AmountChangeModal fixed={amountFor} month={month} onClose={() => setAmountFor(null)} />
      <EndFixedModal fixed={endFor} month={month} onClose={() => setEndFor(null)} />
      <ConfirmDialog
        open={toDelete !== null}
        danger
        title="Excluir despesa fixa?"
        message={
          toDelete ? (
            <>
              Excluir “{toDelete.name}” remove essa despesa de todos os meses, inclusive dos meses passados, e some dos totais e do histórico de pagamentos. Não dá para desfazer.
              <br /><br />
              Se ela só deixou de existir a partir de agora, use <strong>Encerrar</strong>: ela deixa de contar a partir do mês que você escolher e os meses anteriores continuam registrados.
            </>
          ) : ''
        }
        confirmLabel="Excluir de todos os meses"
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </div>
  )
}
