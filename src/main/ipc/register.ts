import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { API_MANIFEST, channelFor, type ChangeScope } from '@shared/contract'
import { UserError } from '../core/errors'
import { firstIssue } from './schemas'
import type { ApiHandlers, Group } from './types'

const GENERIC_ERROR = 'Algo deu errado. Tente de novo.'

/** Throws at startup when the handlers and API_MANIFEST disagree (a missing or an extra method). */
export function assertHandlersMatchManifest(handlers: ApiHandlers): void {
  const problems: string[] = []
  for (const group of Object.keys(API_MANIFEST) as Group[]) {
    const expected = new Set<string>(API_MANIFEST[group])
    const actual = new Set(Object.keys(handlers[group] ?? {}))
    for (const m of expected) if (!actual.has(m)) problems.push(`missing ${group}.${m}`)
    for (const m of actual) if (!expected.has(m)) problems.push(`extra ${group}.${m}`)
  }
  for (const group of Object.keys(handlers)) if (!(group in API_MANIFEST)) problems.push(`extra group ${group}`)
  if (problems.length) throw new Error(`IPC handlers do not match API_MANIFEST: ${problems.join(', ')}`)
}

interface Options {
  /** True only for the app window's main frame showing the app itself. */
  isTrustedSender: (event: IpcMainInvokeEvent) => boolean
  emit: (scope: ChangeScope) => void
}

interface LooseHandler {
  args: { safeParse(v: unknown): { success: true; data: unknown[] } | { success: false; error: Parameters<typeof firstIssue>[0] } }
  changes?: readonly ChangeScope[] | ((result: unknown) => readonly ChangeScope[])
  run: (...args: unknown[]) => unknown
}

export type Invoke = (group: string, method: string, args: unknown[]) => Promise<unknown>

/**
 * Runs one method of the contract: validates the arguments with zod, maps errors to short messages and announces
 * the changes. Shared by the Electron IPC and by the web server, so both behave the same.
 */
export function createInvoker(handlers: ApiHandlers, emit: (scope: ChangeScope) => void): Invoke {
  assertHandlersMatchManifest(handlers)
  return async (group, method, args) => {
    const methods = (API_MANIFEST as Record<string, readonly string[]>)[group]
    if (!methods || !methods.includes(method)) throw new Error('Método desconhecido.')
    const h = (handlers[group as Group] as unknown as Record<string, LooseHandler>)[method]!
    const parsed = h.args.safeParse(args)
    if (!parsed.success) throw new Error(firstIssue(parsed.error))
    let result: unknown
    try {
      result = await h.run(...parsed.data)
    } catch (err) {
      if (err instanceof UserError) throw new Error(err.message)
      console.error(`[ipc] ${group}.${method} failed:`, err)
      throw new Error(GENERIC_ERROR)
    }
    const scopes = typeof h.changes === 'function' ? h.changes(result) : (h.changes ?? [])
    for (const scope of scopes) emit(scope)
    return result
  }
}

/** One ipcMain.handle per method of the contract. Arguments are validated with zod before anything runs. */
export function registerIpc(handlers: ApiHandlers, opts: Options): Invoke {
  const invoke = createInvoker(handlers, opts.emit)
  for (const group of Object.keys(API_MANIFEST) as Group[]) {
    for (const method of API_MANIFEST[group]) {
      ipcMain.handle(channelFor(group, method), async (event, ...args: unknown[]) => {
        if (!opts.isTrustedSender(event)) throw new Error('Acesso negado.')
        return invoke(group, method, args)
      })
    }
  }
  return invoke
}
