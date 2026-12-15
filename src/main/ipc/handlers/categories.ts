import { z } from 'zod'
import { createCategory, listCategories, removeCategory, renameCategory } from '../../categories/categories'
import type { MainContext } from '../context'
import { categoryKind, categoryName, id } from '../schemas'
import type { GroupHandlers } from '../types'

/** Renaming or removing a category also changes what finance lists show, so those send 'finance' too. */
export function categoryHandlers(ctx: MainContext): GroupHandlers<'categories'> {
  return {
    list: { args: z.tuple([categoryKind.optional()]), run: (kind) => listCategories(ctx.core().db, kind) },
    create: { args: z.tuple([categoryKind, categoryName]), changes: ['categories'], run: (kind, name) => createCategory(ctx.core().db, kind, name) },
    rename: { args: z.tuple([id, categoryName]), changes: ['categories', 'finance'], run: (catId, name) => renameCategory(ctx.core().db, catId, name) },
    remove: { args: z.tuple([id]), changes: ['categories', 'finance'], run: (catId) => removeCategory(ctx.core().db, catId) },
  }
}
