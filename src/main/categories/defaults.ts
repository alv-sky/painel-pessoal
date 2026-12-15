import type { DatabaseSync } from 'node:sqlite'
import type { CategoryKind } from '@shared/contract'
import { nameKey } from '../core/text'

/** Starting categories, created once on first run. They are configuration, not sample data: the user can rename or remove them. */
export const DEFAULT_CATEGORIES: Record<CategoryKind, string[]> = {
  lucro: ['Sites', 'Manutenção', 'Outros'],
  despesa: ['Ferramentas', 'Domínio e hospedagem', 'Impostos', 'Outros'],
  fixa: ['Assinaturas', 'Internet', 'Aluguel', 'Outros'],
}

export function seedDefaultCategories(db: DatabaseSync): void {
  const insert = db.prepare('INSERT INTO categories (kind, name, name_key) VALUES ($kind, $name, $key)')
  for (const [kind, names] of Object.entries(DEFAULT_CATEGORIES)) {
    for (const name of names) insert.run({ kind, name, key: nameKey(name) })
  }
}
