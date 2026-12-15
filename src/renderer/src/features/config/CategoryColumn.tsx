import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import type { Category, CategoryKind } from '@shared/contract'
import { useToast } from '@/lib'
import { Button, ConfirmDialog, IconButton, TextInput } from '@/ui'

export interface KindInfo {
  kind: CategoryKind
  title: string
  /** For the delete message: what keeps existing without a category. */
  records: string
  empty: string
  placeholder: string
}

/** Lower case without accents, so "Hospedagem" and "hospedagem" count as the same name. */
const key = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

function nameError(name: string, siblings: Category[], ignoreId?: number): string | undefined {
  if (name.trim() === '') return 'Informe um nome.'
  if (siblings.some((c) => c.id !== ignoreId && key(c.name) === key(name))) return 'Já existe uma categoria com esse nome.'
  return undefined
}

function CategoryRow({ category, siblings, onRenamed, onDelete }: { category: Category; siblings: Category[]; onRenamed: () => void; onDelete: () => void }) {
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(category.name)
  const [saving, setSaving] = useState(false)
  const [touched, setTouched] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const pencil = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)

  // Focus follows the mode: into the field when editing starts, back to the pencil when it ends.
  useEffect(() => {
    if (editing) { input.current?.focus(); input.current?.select() }
    else if (wasEditing.current) pencil.current?.focus()
    wasEditing.current = editing
  }, [editing])

  const error = touched ? nameError(name, siblings, category.id) : undefined
  const start = () => { setName(category.name); setTouched(false); setEditing(true) }
  const stop = () => setEditing(false)

  const submit = async (event?: FormEvent) => {
    event?.preventDefault()
    if (saving) return
    const problem = nameError(name, siblings, category.id)
    if (problem) { setTouched(true); return }
    if (name.trim() === category.name) { stop(); return }
    setSaving(true)
    try {
      await window.api.categories.rename(category.id, name.trim())
      onRenamed()
      stop()
    } catch (err) {
      toast.error(err)
    } finally {
      setSaving(false)
    }
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') { event.stopPropagation(); stop() }
  }

  if (editing) {
    return (
      <li className="cfg-cat-item" data-editing="">
        <form className="cfg-cat-edit" onSubmit={(event) => { void submit(event) }} noValidate>
          <TextInput
            ref={input}
            aria-label={`Novo nome para ${category.name}`}
            aria-describedby={error ? `cat-err-${category.id}` : undefined}
            invalid={Boolean(error)}
            value={name}
            maxLength={60}
            disabled={saving}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={onKeyDown}
          />
          {error ? <p className="gd-error" id={`cat-err-${category.id}`} role="alert" style={{ marginBlockStart: 4 }}>{error}</p> : null}
        </form>
        <IconButton label="Salvar nome" icon={<Check aria-hidden="true" />} size="sm" variant="ghost" disabled={saving} onClick={() => { void submit() }} />
        <IconButton label="Cancelar" icon={<X aria-hidden="true" />} size="sm" variant="ghost" disabled={saving} onClick={stop} />
      </li>
    )
  }

  return (
    <li className="cfg-cat-item">
      <span className="cfg-cat-name gd-ellipsis" title={category.name}>{category.name}</span>
      <IconButton ref={pencil} label={`Renomear ${category.name}`} icon={<Pencil aria-hidden="true" />} size="sm" variant="ghost" onClick={start} />
      <IconButton label={`Excluir ${category.name}`} icon={<Trash2 aria-hidden="true" />} size="sm" variant="ghost" onClick={onDelete} />
    </li>
  )
}

/** One kind of category: its list with rename and delete, and a field to add a new one. */
export function CategoryColumn({ info, categories, onChanged }: { info: KindInfo; categories: Category[]; onChanged: () => void }) {
  const toast = useToast()
  const [name, setName] = useState('')
  const [touched, setTouched] = useState(false)
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<Category | null>(null)
  const headingId = `cat-${info.kind}`

  const error = touched ? nameError(name, categories) : undefined

  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (adding) return
    if (nameError(name, categories)) { setTouched(true); return }
    setAdding(true)
    try {
      await window.api.categories.create(info.kind, name.trim())
      setName('')
      setTouched(false)
      onChanged()
    } catch (err) {
      toast.error(err)
    } finally {
      setAdding(false)
    }
  }

  return (
    <section className="cfg-cat" aria-labelledby={headingId}>
      <div className="cfg-cat-head">
        <h3 id={headingId}>{info.title}</h3>
        <span className="cfg-cat-count">{categories.length === 1 ? '1 categoria' : `${categories.length} categorias`}</span>
      </div>

      {categories.length === 0 ? (
        <p className="cfg-cat-empty">{info.empty}</p>
      ) : (
        <ul className="cfg-cat-list" aria-label={info.title}>
          {categories.map((category) => (
            <CategoryRow key={category.id} category={category} siblings={categories} onRenamed={onChanged} onDelete={() => setRemoving(category)} />
          ))}
        </ul>
      )}

      <form className="cfg-cat-add" onSubmit={(event) => { void add(event) }} noValidate>
        <div className="cfg-cat-add-row">
          <TextInput
            aria-label={`Nova categoria de ${info.title.toLowerCase()}`}
            aria-describedby={error ? `${headingId}-err` : undefined}
            invalid={Boolean(error)}
            placeholder={info.placeholder}
            maxLength={60}
            value={name}
            disabled={adding}
            onChange={(event) => { setName(event.target.value); setTouched(false) }}
          />
          <Button type="submit" variant="secondary" icon={<Plus aria-hidden="true" />} loading={adding} aria-label={`Adicionar categoria de ${info.title.toLowerCase()}`} />
        </div>
        {error ? <p className="gd-error" id={`${headingId}-err`} role="alert">{error}</p> : null}
      </form>

      <ConfirmDialog
        open={removing !== null}
        danger
        title={`Excluir a categoria “${removing?.name ?? ''}”?`}
        message={`${info.records} que usam esta categoria não são apagados: eles continuam existindo, só ficam sem categoria. A categoria some da lista e isso não pode ser desfeito.`}
        confirmLabel="Excluir categoria"
        onConfirm={async () => {
          if (!removing) return
          await window.api.categories.remove(removing.id)
          onChanged()
        }}
        onClose={() => setRemoving(null)}
      />
    </section>
  )
}
