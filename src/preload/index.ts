import { contextBridge, ipcRenderer } from 'electron'
import { API_MANIFEST, CHANGED_EVENT, channelFor, type ChangeScope } from '@shared/contract'

/** Electron wraps handler errors as "Error invoking remote method 'x': Error: msg". Keep only msg. */
function clean(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err)
  return new Error(raw.replace(/^Error invoking remote method '[^']+': (?:[A-Za-z]*Error: )?/, ''))
}

const api: Record<string, unknown> = {}
for (const [group, methods] of Object.entries(API_MANIFEST)) {
  const g: Record<string, unknown> = {}
  for (const method of methods) {
    const channel = channelFor(group, method)
    g[method] = (...args: unknown[]) => ipcRenderer.invoke(channel, ...args).catch((e) => { throw clean(e) })
  }
  api[group] = g
}
api.onChanged = (cb: (scope: ChangeScope) => void) => {
  const listener = (_e: unknown, scope: ChangeScope) => cb(scope)
  ipcRenderer.on(CHANGED_EVENT, listener)
  return () => { ipcRenderer.removeListener(CHANGED_EVENT, listener) }
}

contextBridge.exposeInMainWorld('api', api)
