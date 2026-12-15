import type { DatabaseSync } from 'node:sqlite'
import type { Category, CategoryKind } from '@shared/contract'
import { fail } from '../core/errors'
import { cleanName, compareText, nameKey } from '../core/text'
import { all, one, run } from '../db/sql'

interface Row { id: number; kind: CategoryKind; name: string; name_key: string }

const toCategory = (r: Row): Category => ({ id: r.id, kind: r.kind, name: r.name })

/** Alphabetical (pt-BR), with "Outros" last. */
function sortCategories(rows: Row[]): Row[] {
  return rows.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind.localeCompare(b.kind)
    const ao = a.name_key === 'outros' ? 1 : 0
    const bo = b.name_key === 'outros' ? 1 : 0
    return ao - bo || compareText(a.name, b.name)
  })
}

export function listCategories(db: DatabaseSync, kind?: CategoryKind): Category[] {
  const rows = kind
    ? all<Row>(db, 'SELECT * FROM categories WHERE kind = $kind', { kind })
    : all<Row>(db, 'SELECT * FROM categories')
  return sortCategories(rows).map(toCategory)
}

export function getCategory(db: DatabaseSync, id: number): Category {
  const row = one<Row>(db, 'SELECT * FROM categories WHERE id = $id', { id })
  if (!row) fail('Categoria não encontrada.')
  return toCategory(row)
}

/** Throws unless id is null or a category of the given kind. */
export function assertCategoryKind(db: DatabaseSync, id: number | null, kind: CategoryKind): void {
  if (id === null) return
  const row = one<Row>(db, 'SELECT * FROM categories WHERE id = $id', { id })
  if (!row) fail('A categoria escolhida não existe mais.')
  if (row.kind !== kind) fail('Essa categoria não pode ser usada aqui.')
}

function assertUniqueName(db: DatabaseSync, kind: CategoryKind, name: string, exceptId: number): string {
  const clean = cleanName(name)
  if (!clean) fail('Informe o nome da categoria.')
  if (clean.length > 60) fail('O nome da categoria pode ter no máximo 60 caracteres.')
  const clash = one<Row>(db, 'SELECT * FROM categories WHERE kind = $kind AND name_key = $key AND id <> $id', { kind, key: nameKey(clean), id: exceptId })
  if (clash) fail('Já existe uma categoria com esse nome.')
  return clean
}

export function createCategory(db: DatabaseSync, kind: CategoryKind, name: string): Category {
  const clean = assertUniqueName(db, kind, name, 0)
  const { lastId } = run(db, 'INSERT INTO categories (kind, name, name_key) VALUES ($kind, $name, $key)', { kind, name: clean, key: nameKey(clean) })
  return getCategory(db, lastId)
}

export function renameCategory(db: DatabaseSync, id: number, name: string): Category {
  const current = getCategory(db, id)
  const clean = assertUniqueName(db, current.kind, name, id)
  run(db, 'UPDATE categories SET name = $name, name_key = $key WHERE id = $id', { id, name: clean, key: nameKey(clean) })
  return getCategory(db, id)
}

/** Entries and fixed expenses that used it keep existing, without category (ON DELETE SET NULL). */
export function removeCategory(db: DatabaseSync, id: number): void {
  getCategory(db, id)
  run(db, 'DELETE FROM categories WHERE id = $id', { id })
}
