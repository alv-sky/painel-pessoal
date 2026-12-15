import { useMemo, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import type { Category, CategoryKind } from '@shared/contract'
import { Button, Field, Select, TextInput } from '@/ui'
import { useEscapeLayer } from '@/ui/useOverlay'
import { errorMessage, useToast } from '@/lib'

const NEW_CATEGORY = '__nova__'

interface CategoryFieldProps {
  kind: CategoryKind
  categories: readonly Category[]
  /** Category id as a string, or '' for none. */
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}

/** Category select with a "Nova categoria" option that creates the category right there and selects it. */
export function CategoryField({ kind, categories, value, onChange, disabled }: CategoryFieldProps) {
  const toast = useToast()
  const [created, setCreated] = useState<Category[]>([])
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)

  const options = useMemo(() => {
    const all = [...categories, ...created.filter((c) => !categories.some((known) => known.id === c.id))]
    return [
      { value: '', label: 'Sem categoria' },
      ...all.map((c) => ({ value: String(c.id), label: c.name })),
      { value: NEW_CATEGORY, label: '+ Nova categoria…' },
    ]
  }, [categories, created])

  const cancel = () => { setCreating(false); setName(''); setError(null) }
  useEscapeLayer(creating, cancel)

  const create = async () => {
    if (busyRef.current) return
    const trimmed = name.trim()
    if (!trimmed) { setError('Digite o nome da categoria.'); return }
    busyRef.current = true
    setBusy(true)
    try {
      const category = await window.api.categories.create(kind, trimmed)
      setCreated((list) => [...list, category])
      onChange(String(category.id))
      cancel()
    } catch (err) {
      setError(errorMessage(err))
      toast.error(err)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return (
    <div className="gd-stack" style={{ gap: 8 }}>
      <Field label="Categoria">
        <Select
          value={value}
          options={options}
          disabled={disabled}
          onChange={(next) => {
            if (next === NEW_CATEGORY) setCreating(true)
            else { setCreating(false); onChange(next) }
          }}
        />
      </Field>
      {creating ? (
        <Field label="Nome da nova categoria" error={error ?? undefined}>
          <TextInput
            value={name}
            autoFocus
            maxLength={40}
            placeholder="Ex.: Hospedagem"
            disabled={busy}
            onChange={(event) => { setName(event.target.value); setError(null) }}
            onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void create() } }}
            suffix={
              <span className="gd-row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                <Button size="sm" variant="primary" loading={busy} icon={<Check aria-hidden="true" />} onClick={() => void create()}>Criar</Button>
                <Button size="sm" variant="ghost" disabled={busy} icon={<X aria-hidden="true" />} onClick={cancel} aria-label="Cancelar nova categoria" />
              </span>
            }
          />
        </Field>
      ) : null}
    </div>
  )
}
