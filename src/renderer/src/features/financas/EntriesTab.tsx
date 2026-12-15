import { useEffect, useMemo, useState } from 'react'
import { Download, Plus, Search, SearchX, TrendingDown, TrendingUp } from 'lucide-react'
import type { Entry, EntryFilter, EntryKind, YearMonth } from '@shared/contract'
import { firstDay, lastDay } from '@shared/dates'
import { formatBRL } from '@shared/money'
import { Button, Checkbox, ConfirmDialog, EmptyState, GlassCard, Segmented, Select, Skeleton, TextInput } from '@/ui'
import { useData, useRoute, useToast } from '@/lib'
import { ENTRY_COPY, monthTitle, useCategories, useDebounced, useScrollToRow } from './common'
import { EntryFormModal } from './EntryFormModal'
import { EntryTable, entryRowId } from './EntryTable'

type Scope = 'mes' | 'todos'

interface EntriesTabProps {
  kind: EntryKind
  month: YearMonth
  highlightId: number | null
}

/** Lucros or Despesas: filters, table, total, create/edit/delete and CSV export. */
export function EntriesTab({ kind, month, highlightId }: EntriesTabProps) {
  const copy = ENTRY_COPY[kind]
  const toast = useToast()
  const { params, clearParam } = useRoute()

  const [scope, setScope] = useState<Scope>('mes')
  const [text, setText] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [form, setForm] = useState<{ entry: Entry | null } | null>(null)
  const [toDelete, setToDelete] = useState<Entry | null>(null)
  const [deleteAll, setDeleteAll] = useState(false)
  const [exporting, setExporting] = useState(false)

  const query = useDebounced(text.trim())
  const categories = useCategories(kind)

  const filter = useMemo<EntryFilter>(() => ({
    kind,
    ...(scope === 'mes' ? { from: firstDay(month), to: lastDay(month) } : {}),
    ...(categoryId ? { categoryId: Number(categoryId) } : {}),
    ...(query ? { text: query } : {}),
  }), [kind, scope, month, categoryId, query])
  const entries = useData(() => window.api.finance.listEntries(filter), [filter], ['finance', 'sites', 'categories'])

  // ?novo=lucro|despesa: open the create dialog, then clear the parameter so it can be asked for again.
  const novo = params.novo
  useEffect(() => {
    if (novo !== kind) return
    setForm({ entry: null })
    clearParam('novo')
  }, [novo, kind, clearParam])

  // A category chosen as filter that no longer exists would hide everything.
  useEffect(() => {
    if (categoryId && categories.data && !categories.data.some((c) => String(c.id) === categoryId)) setCategoryId('')
  }, [categories.data, categoryId])

  useScrollToRow(highlightId === null ? null : entryRowId(highlightId), entries.data)

  const list = entries.data
  const total = useMemo(() => (list ?? []).reduce((sum, entry) => sum + entry.amountCents, 0), [list])
  const filtered = text.trim() !== '' || categoryId !== ''
  const clearFilters = () => { setText(''); setCategoryId('') }

  const exportCsv = async () => {
    setExporting(true)
    try {
      const path = await window.api.finance.exportCsv({ type: copy.csvType, filter })
      if (path) toast.success(`CSV salvo em ${path}`)
    } catch (err) {
      toast.error(err)
    } finally {
      setExporting(false)
    }
  }

  const confirmDelete = async () => {
    if (!toDelete) return
    if (toDelete.installment && deleteAll) {
      const removed = await window.api.finance.deleteInstallments(toDelete.id)
      toast.success(removed === 1 ? copy.deleted : `${removed} parcelas excluídas.`)
    } else {
      await window.api.finance.deleteEntry(toDelete.id)
      toast.success(copy.deleted)
    }
    entries.reload()
  }

  const title = scope === 'mes' ? `${kind === 'lucro' ? 'Lucros' : 'Despesas'} de ${monthTitle(month).toLowerCase()}` : copy.allTitle
  const newButton = (
    <Button variant="primary" icon={<Plus aria-hidden="true" />} onClick={() => setForm({ entry: null })} data-testid={`novo-${kind}`}>{copy.newLabel}</Button>
  )

  let body
  if (list === undefined && entries.error === null) {
    body = (
      <div className="gd-stack" aria-busy="true" aria-label="Carregando lançamentos">
        {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={38} radius={10} />)}
      </div>
    )
  } else if (list === undefined) {
    body = (
      <EmptyState
        icon={<SearchX />}
        title="Não foi possível carregar"
        text={entries.error}
        action={<Button onClick={entries.reload}>Tentar de novo</Button>}
      />
    )
  } else if (list.length === 0 && filtered) {
    body = (
      <EmptyState
        icon={<SearchX />}
        title="Nenhum resultado"
        text="Nada combina com a busca e a categoria escolhidas."
        action={<Button onClick={clearFilters}>Limpar filtros</Button>}
      />
    )
  } else if (list.length === 0 && scope === 'todos') {
    body = <EmptyState icon={kind === 'lucro' ? <TrendingUp /> : <TrendingDown />} title={copy.firstRunTitle} text={copy.firstRunText} action={newButton} />
  } else if (list.length === 0) {
    body = (
      <EmptyState
        icon={kind === 'lucro' ? <TrendingUp /> : <TrendingDown />}
        title={copy.monthEmptyTitle(month)}
        text={`${copy.firstRunText} Ou veja ${copy.thePlural} de todos os meses.`}
        action={<span className="gd-row" style={{ justifyContent: 'center' }}>{newButton}<Button onClick={() => setScope('todos')}>Ver todos os meses</Button></span>}
      />
    )
  } else {
    body = (
      <>
        <EntryTable kind={kind} entries={list} highlightId={highlightId} onEdit={(entry) => setForm({ entry })} onDelete={(entry) => { setDeleteAll(false); setToDelete(entry) }} />
        <div className="fin-total">
          <span className="gd-muted">{list.length === 1 ? '1 lançamento' : `${list.length} lançamentos`}{filtered ? ' na busca' : ''}</span>
          <span>
            <span className="gd-muted">Total </span>
            <strong className={`gd-num ${kind === 'lucro' ? 'gd-pos' : 'gd-neg'}`} data-testid="entradas-total">{formatBRL(total)}</strong>
          </span>
        </div>
      </>
    )
  }

  return (
    <GlassCard
      title={title}
      action={
        <div className="gd-row">
          <Button icon={<Download aria-hidden="true" />} loading={exporting} onClick={() => void exportCsv()} disabled={list === undefined || list.length === 0} data-testid="exportar-csv">Exportar CSV</Button>
          {newButton}
        </div>
      }
    >
      <div className="fin-toolbar">
        <TextInput
          className="fin-search"
          type="search"
          value={text}
          placeholder="Buscar por descrição, site, categoria…"
          aria-label="Buscar lançamentos"
          prefix={<Search aria-hidden="true" style={{ inlineSize: 15, blockSize: 15 }} />}
          onChange={(event) => setText(event.target.value)}
        />
        <Select
          className="fin-cat"
          aria-label="Filtrar por categoria"
          value={categoryId}
          onChange={setCategoryId}
          options={[{ value: '', label: 'Todas as categorias' }, ...(categories.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))]}
        />
        <Segmented<Scope>
          label="Período da lista"
          size="sm"
          value={scope}
          onChange={setScope}
          options={[{ value: 'mes', label: 'No mês' }, { value: 'todos', label: 'Todos os meses' }]}
        />
        {filtered ? <Button variant="ghost" size="sm" onClick={clearFilters}>Limpar filtros</Button> : null}
      </div>
      <div className="fin-body">{body}</div>

      <EntryFormModal open={form !== null} kind={kind} entry={form?.entry ?? null} categories={categories.data ?? []} onClose={() => setForm(null)} />
      <ConfirmDialog
        open={toDelete !== null}
        danger
        title={copy.deleteTitle}
        message={toDelete ? (
          <>
            {toDelete.installment && deleteAll
              ? `Todas as ${toDelete.installment.count} parcelas de “${toDelete.description}” serão removidas. Essa ação não pode ser desfeita.`
              : toDelete.installment
              ? `Parcela ${toDelete.installment.number} de ${toDelete.installment.count} de “${toDelete.description}”, ${formatBRL(toDelete.amountCents)}, será removida. Essa ação não pode ser desfeita.`
              : `“${toDelete.description}”, ${formatBRL(toDelete.amountCents)}, será removido. Essa ação não pode ser desfeita.`}
            {toDelete.installment ? (
              <Checkbox
                className="fin-del-all"
                checked={deleteAll}
                onChange={setDeleteAll}
                label={`Excluir todas as ${toDelete.installment.count} parcelas`}
                data-testid="excluir-todas-parcelas"
              />
            ) : null}
          </>
        ) : ''}
        confirmLabel="Excluir"
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </GlassCard>
  )
}
