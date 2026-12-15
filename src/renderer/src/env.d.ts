/// <reference types="vite/client" />
import type { Api } from '@shared/contract'

declare global {
  interface Window {
    /** Typed bridge to the main process. See src/shared/contract.ts. */
    api: Api
  }
}
export {}
