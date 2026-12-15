import { app } from 'electron'
import type { ChangeScope, WebAccessInput, WebAccessStatus } from '@shared/contract'
import { fail } from '../core/errors'
import type { Invoke } from '../ipc/register'
import { AccessStore, DEFAULT_PORT, MIN_PASSWORD_LENGTH } from './access'
import { tailscaleAddresses, WebServer } from './server'

export interface WebServiceDeps {
  dataDir: string
  rendererDir: string
  mediaDir: () => string
}

/** Turns the phone access on and off and keeps the server in step with its saved settings. */
export class WebService {
  private readonly access: AccessStore
  private readonly server: WebServer
  private invoke: Invoke | null = null
  private urls: string[] = []

  constructor(deps: WebServiceDeps) {
    this.access = new AccessStore(deps.dataDir)
    this.server = new WebServer({ access: this.access, rendererDir: deps.rendererDir, mediaDir: deps.mediaDir, invoke: () => this.invoke })
  }

  /** The API the server runs once the handlers exist. */
  attach(invoke: Invoke): void { this.invoke = invoke }

  /** True when the app should keep running in the tray after the window closes. */
  get active(): boolean { return this.access.enabled && this.server.running }

  broadcast(scope: ChangeScope): void { this.server.broadcast(scope) }

  async init(): Promise<void> {
    if (!this.access.enabled || !this.access.hasPassword) return
    try {
      this.urls = await this.server.start(this.access.port)
    } catch (err) {
      console.error('[web] could not start:', err)
    }
  }

  async stop(): Promise<void> { await this.server.stop() }

  status(): WebAccessStatus {
    return {
      enabled: this.access.enabled,
      hasPassword: this.access.hasPassword,
      port: this.access.port,
      running: this.server.running,
      urls: this.server.running ? this.urls : [],
      tailscale: tailscaleAddresses().length > 0,
      // On Windows the entry is matched by its args too: read it with the same args it was written with.
      startWithWindows: app.isPackaged && app.getLoginItemSettings({ args: ['--background'] }).openAtLogin,
    }
  }

  async configure(input: WebAccessInput): Promise<WebAccessStatus> {
    const port = input.port ?? this.access.port
    if (!Number.isInteger(port) || port < 1024 || port > 65535) fail('Use uma porta entre 1024 e 65535.')
    if (input.password !== undefined && input.password.length < MIN_PASSWORD_LENGTH) fail(`A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`)
    if (input.enabled && !this.access.hasPassword && input.password === undefined) fail('Defina uma senha antes de ligar o acesso pelo celular.')

    if (input.enabled) {
      // Start first: when the port is taken nothing about the saved settings changes.
      try {
        this.urls = await this.server.start(port)
      } catch (err) {
        await this.init()
        const code = (err as NodeJS.ErrnoException).code
        fail(code === 'EADDRINUSE' ? `A porta ${port} já está em uso. Escolha outra.` : 'Não foi possível ligar o acesso pelo celular.')
      }
      if (input.password !== undefined) this.access.setPassword(input.password)
      this.access.setPort(port)
      this.access.setEnabled(true)
    } else {
      await this.server.stop()
      this.urls = []
      this.access.setEnabled(false)
      if (input.password !== undefined) this.access.setPassword(input.password)
    }
    if (app.isPackaged && input.startWithWindows !== undefined) {
      app.setLoginItemSettings({ openAtLogin: input.startWithWindows && input.enabled, args: ['--background'] })
    }
    return this.status()
  }
}

export { DEFAULT_PORT }
