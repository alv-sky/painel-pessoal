import type { BrowserWindow } from 'electron'
import type { ChangeScope, Tone } from '@shared/contract'
import type { Core } from '../core/core'
import type { Store } from '../core/store'
import type { PreviewService } from '../sites/previews'
import type { WebService } from '../web/service'

/** Everything the IPC handlers need from the running app. */
export interface MainContext {
  store: Store
  /** The current database and folders (restoring a backup replaces the database). */
  core(): Core
  window(): BrowserWindow | null
  emit(scope: ChangeScope): void
  previews: PreviewService
  appVersion: string
  setTone(tone: Tone): void
  web: WebService
}
