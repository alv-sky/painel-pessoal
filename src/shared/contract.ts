/**
 * The single contract between the main process and the renderer.
 * Main implements `Api` (one ipcMain.handle per method, channel = channelFor(group, method)).
 * The preload exposes it as `window.api`. Nothing else crosses the bridge.
 *
 * Conventions
 * - Money is always an integer number of cents (centavos). Never a float.
 * - ISODate = "YYYY-MM-DD" (local calendar date). YearMonth = "YYYY-MM". ISODateTime = Date.toISOString().
 * - A handler that fails throws an Error whose message is a short pt-BR sentence that can be shown to the user.
 * - Every mutation makes main send CHANGED_EVENT with a ChangeScope to the window, so views can refetch.
 */

export type ISODate = string
export type YearMonth = string
export type ISODateTime = string

// ---------------------------------------------------------------- categories

export type CategoryKind = 'lucro' | 'despesa' | 'fixa'
export interface Category {
  id: number
  kind: CategoryKind
  name: string
}

// ---------------------------------------------------------------- finance: lucros and despesas

export type EntryKind = 'lucro' | 'despesa'

/** How a despesa was paid. Lucros always have null. */
export type PaymentMethod = 'pix' | 'cartao'
export const PAYMENT_METHODS: readonly PaymentMethod[] = ['pix', 'cartao']
export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = { pix: 'Pix', cartao: 'Cartão de crédito' }

export interface Entry {
  id: number
  kind: EntryKind
  description: string
  amountCents: number
  date: ISODate
  categoryId: number | null
  categoryName: string | null
  /** Optional linked site. */
  siteId: number | null
  siteName: string | null
  /** Despesas only; null when not informed. */
  paymentMethod: PaymentMethod | null
  /** Despesa parcelada: which installment this is (1-based) out of how many. Null = à vista. */
  installment: { number: number; count: number } | null
  notes: string
  createdAt: ISODateTime
}

export const MAX_INSTALLMENTS = 48

export interface EntryInput {
  kind: EntryKind
  description: string
  /** Integer cents, > 0. */
  amountCents: number
  date: ISODate
  categoryId: number | null
  siteId: number | null
  /** Despesas only; ignored (saved as null) for lucros. Omitted = not informed. */
  paymentMethod?: PaymentMethod | null
  /**
   * Despesas only, on create: 2..MAX_INSTALLMENTS splits amountCents (the total) into that many monthly entries,
   * the first on `date`, the leftover cents on the first one. Omitted or 1 = à vista. Ignored on update.
   */
  installments?: number
  notes: string
}

export interface EntryFilter {
  kind?: EntryKind
  /** Inclusive. */
  from?: ISODate
  /** Inclusive. */
  to?: ISODate
  categoryId?: number
  /** Matches description, notes, category name and site name, case and accent insensitive. */
  text?: string
}

// ---------------------------------------------------------------- finance: despesas fixas

/** The amount of a fixed expense from a given month on. Earlier months keep the earlier amount. */
export interface FixedAmount {
  fromMonth: YearMonth
  amountCents: number
}

export interface FixedExpense {
  id: number
  name: string
  /** 1..31. In a shorter month the due date is that month's last day. */
  dueDay: number
  categoryId: number | null
  categoryName: string | null
  /** First month it counts. */
  startMonth: YearMonth
  /** Last month it counts (inclusive), or null when it has no end. */
  endMonth: YearMonth | null
  notes: string
  /** Sorted by fromMonth ascending. Never empty. */
  amounts: FixedAmount[]
  /** Amount effective in the current calendar month (or the latest amount if it ended, the first if not started). */
  currentAmountCents: number
  createdAt: ISODateTime
}

export interface FixedExpenseInput {
  name: string
  amountCents: number
  dueDay: number
  categoryId: number | null
  startMonth: YearMonth
  endMonth: YearMonth | null
  notes: string
}

/** Everything except the amount, which changes only through setFixedAmount. */
export interface FixedExpenseUpdate {
  name: string
  dueDay: number
  categoryId: number | null
  startMonth: YearMonth
  endMonth: YearMonth | null
  notes: string
}

/** One fixed expense in one month. */
export interface FixedOccurrence {
  fixedId: number
  name: string
  month: YearMonth
  dueDate: ISODate
  amountCents: number
  paid: boolean
  paidAt: ISODateTime | null
  categoryId: number | null
  categoryName: string | null
}

export interface MonthSummary {
  month: YearMonth
  lucrosCents: number
  despesasCents: number
  /** Every fixed expense active in the month, paid or not. */
  fixasCents: number
  fixasPagasCents: number
  fixasPendentesCents: number
  /** lucros - despesas - fixas */
  saldoCents: number
}

/** Filter of the Despesas fixas tab, for the month's occurrences, the Cadastro list and the CSV. */
export interface FixedFilter {
  categoryId?: number
  /** Matches name, notes and category name, case and accent insensitive. */
  text?: string
}

export type CsvExportRequest =
  | { type: 'lucros' | 'despesas'; filter: EntryFilter }
  /** The month's occurrences; with `filter`, only those that match it (what the tab shows). */
  | { type: 'fixas'; month: YearMonth; filter?: FixedFilter }

// ---------------------------------------------------------------- sites

/** Contact status labels are shown to the user exactly as written here, lowercase. */
export const STATUS_MENSAGEM_ENVIADA = 'mensagem enviada'
export const STATUS_PROPOSTA_NEGADA = 'proposta negada'
export const STATUS_PROPOSTA_ACEITA = 'proposta aceita'
export const CONTACT_STATUSES = [STATUS_MENSAGEM_ENVIADA, STATUS_PROPOSTA_NEGADA, STATUS_PROPOSTA_ACEITA] as const
export type ContactStatus = (typeof CONTACT_STATUSES)[number]

export type SiteProgress = 'em_desenvolvimento' | 'concluido'
export const PROGRESS_LABEL: Record<SiteProgress, string> = {
  em_desenvolvimento: 'Em desenvolvimento',
  concluido: 'Concluído',
}

export type PreviewState = 'none' | 'capturing' | 'ok' | 'failed'

export interface Site {
  id: number
  name: string
  /** 'url' = http(s) address. 'file' = absolute path of a local .html file. */
  sourceType: 'url' | 'file'
  source: string
  /** Name of the project folder inside %USERPROFILE%\sites\projetos (sent to the Recycle Bin when the site is deleted), or "". */
  projectFolder: string
  clientName: string
  /** E.164 with plus sign, for example "+5511999998888", or "" when not informed. */
  whatsapp: string
  priceCents: number | null
  deliveryDate: ISODate | null
  notes: string
  progress: SiteProgress
  contactStatus: ContactStatus | null
  /** When contactStatus last changed (set or cleared). */
  contactStatusAt: ISODateTime | null
  previewState: PreviewState
  /**
   * app-media:// URL ready for <img src>, with a cache-busting query, or null when the site has no image.
   * Always set in 'ok'. Also set in 'capturing' and 'failed' when an earlier image is kept: a capture that runs or
   * fails does not remove it (show it with the loading state or with previewError).
   */
  previewUrl: string | null
  /** Kind of the image in previewUrl (null when there is none): 'captura' = taken by the app, 'upload' = image the user chose. */
  previewKind: 'captura' | 'upload' | null
  previewError: string | null
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

export interface SiteInput {
  name: string
  sourceType: 'url' | 'file'
  /** May be "" (site without address yet). */
  source: string
  /** Folder name inside %USERPROFILE%\sites\projetos, or "". Optional: "" falls back to the folder of a local .html source. */
  projectFolder?: string
  clientName: string
  /** Any common format; main normalises with normalizeWhatsApp and rejects invalid numbers. "" is allowed. */
  whatsapp: string
  priceCents: number | null
  deliveryDate: ISODate | null
  notes: string
  progress: SiteProgress
}

export interface StatusEvent {
  id: number
  siteId: number
  /** null = status cleared. */
  status: ContactStatus | null
  at: ISODateTime
}

// ---------------------------------------------------------------- settings

export type BackgroundMode = 'preto' | 'branco' | 'imagem'
export type Tone = 'claro' | 'escuro'

export interface BackgroundSettings {
  mode: BackgroundMode
  /** app-media:// URL of the uploaded image, or null when none was uploaded or its file is gone (see imageMissing). */
  imageUrl: string | null
  /**
   * True when an image was chosen but its file is gone (imageUrl is then null). Main always sets it; optional only
   * so older literals still type-check. Mode 'imagem' with imageMissing must fall back to Preto with a message,
   * and switching back to 'imagem' is refused until another image is chosen.
   */
  imageMissing?: boolean
  /** 'auto' picks the tokens from the image brightness (imageTone). Only used when mode is 'imagem'. */
  tone: 'auto' | Tone
  /** Computed by main when the image is chosen: 'claro' = bright image, so use light tokens (dark text). */
  imageTone: Tone
  /** Blur of the image in px, 0..40. */
  blur: number
  /** Darkening of the image in percent, 0..80. */
  dim: number
}

export interface Settings {
  background: BackgroundSettings
  /** Supports {cliente} {site} {link} {valor}. */
  messageTemplate: string
  /** Days after 'mensagem enviada' before a site shows up in follow-up. */
  followUpDays: number
  /** Optional monthly profit goal. */
  monthlyGoalCents: number | null
  /** Country calling code used for numbers typed without one. */
  defaultCountryCode: string
}

export const DEFAULT_MESSAGE_TEMPLATE =
  'Olá, {cliente}! Tudo bem? Criei um site para o seu negócio, o {site}. Dá uma olhada: {link}\n\nSe gostar, o valor é {valor}. Posso te explicar os detalhes?'

export const DEFAULT_SETTINGS: Settings = {
  background: { mode: 'preto', imageUrl: null, imageMissing: false, tone: 'auto', imageTone: 'escuro', blur: 0, dim: 20 },
  messageTemplate: DEFAULT_MESSAGE_TEMPLATE,
  followUpDays: 3,
  monthlyGoalCents: null,
  defaultCountryCode: '55',
}

export type SettingsPatch = Partial<Omit<Settings, 'background'>> & {
  background?: Partial<Pick<BackgroundSettings, 'mode' | 'tone' | 'blur' | 'dim'>>
}

/** Tokens to use for a background: Preto -> escuro, Branco -> claro, Imagem -> chosen or computed tone. */
export function resolveTone(bg: BackgroundSettings): Tone {
  if (bg.mode === 'preto') return 'escuro'
  if (bg.mode === 'branco') return 'claro'
  if (!bg.imageUrl) return 'escuro'
  return bg.tone === 'auto' ? bg.imageTone : bg.tone
}

// ---------------------------------------------------------------- misc data

export type ActivityType = 'lucro' | 'despesa' | 'fixa_paga' | 'site_criado' | 'site_concluido' | 'status'
export interface ActivityItem {
  id: string
  type: ActivityType
  /** Short pt-BR title, for example the entry description or the site name. */
  title: string
  /** Secondary text. For type 'status' this is the status label exactly as written, or "status removido". */
  detail: string
  amountCents: number | null
  at: ISODateTime
}

export interface SearchResult {
  type: 'site' | 'lucro' | 'despesa' | 'fixa'
  id: number
  title: string
  subtitle: string
  /** Hash route to open, for example "#/sites?site=3" or "#/financas?tab=lucros&id=9". */
  route: string
}

export interface DataInfo {
  appVersion: string
  dataDir: string
  dbPath: string
  mediaDir: string
}

/** Access to the panel from a phone (a small web server inside the app, protected by a password). */
export interface WebAccessStatus {
  enabled: boolean
  hasPassword: boolean
  port: number
  /** The server is listening right now. */
  running: boolean
  /** Addresses that open the panel: this computer first, then the Tailscale ones. */
  urls: string[]
  /** A Tailscale address was found on this computer. */
  tailscale: boolean
  startWithWindows: boolean
}

export interface WebAccessInput {
  enabled: boolean
  /** A new password (at least 6 characters). Every phone has to sign in again. */
  password?: string
  port?: number
  startWithWindows?: boolean
}

// ---------------------------------------------------------------- economias (dinheiro guardado)

/** Um lugar onde há dinheiro guardado (poupança, reserva, caixinha...). */
export interface Saving {
  id: number
  name: string
  amountCents: number
  notes: string
  updatedAt: ISODateTime
}

export interface SavingInput {
  name: string
  amountCents: number
  notes: string
}

/** Guardar ou retirar dinheiro de uma economia. Cria também o lançamento em Finanças, na data dada. */
export interface SavingMove {
  amountCents: number
  date: ISODate
}

/** Categorias usadas nos lançamentos automáticos das Economias (criadas na primeira vez, se não existirem). */
export const SAVING_DEPOSIT_CATEGORY = 'Economias'
export const SAVING_WITHDRAW_CATEGORY = 'Retirada de economias'

export type ChangeScope = 'finance' | 'sites' | 'settings' | 'categories' | 'all'
export const CHANGED_EVENT = 'data:changed'

// ---------------------------------------------------------------- the API

export interface Api {
  savings: {
    /** Maior valor primeiro. */
    list(): Promise<Saving[]>
    /** expenseDate: lança o valor inicial como despesa em Finanças nessa data (null = não lança). */
    create(input: SavingInput, expenseDate: ISODate | null): Promise<Saving>
    /** Corrige nome, valor ou observação, sem lançar nada em Finanças. */
    update(id: number, input: SavingInput): Promise<Saving>
    remove(id: number): Promise<void>
    /** Soma ao valor guardado e lança uma despesa (categoria Economias). */
    deposit(id: number, move: SavingMove): Promise<Saving>
    /** Tira do valor guardado e lança um lucro (categoria Retirada de economias). */
    withdraw(id: number, move: SavingMove): Promise<Saving>
  }
  finance: {
    /** Newest date first. */
    listEntries(filter: EntryFilter): Promise<Entry[]>
    createEntry(input: EntryInput): Promise<Entry>
    updateEntry(id: number, input: EntryInput): Promise<Entry>
    deleteEntry(id: number): Promise<void>
    /** Removes every installment of the parcelamento this entry belongs to. Returns how many were removed. */
    deleteInstallments(id: number): Promise<number>

    /** Ordered by due day, then name. Without a filter, every fixed expense. */
    listFixed(filter?: FixedFilter): Promise<FixedExpense[]>
    createFixed(input: FixedExpenseInput): Promise<FixedExpense>
    updateFixed(id: number, update: FixedExpenseUpdate): Promise<FixedExpense>
    /** Sets the amount from `fromMonth` on. Months before it keep their amount. Replaces an existing change at the same month. */
    setFixedAmount(id: number, fromMonth: YearMonth, amountCents: number): Promise<FixedExpense>
    deleteFixed(id: number): Promise<void>
    /** Every fixed expense active in the month (that matches the filter, if given), ordered by due date. */
    fixedOccurrences(month: YearMonth, filter?: FixedFilter): Promise<FixedOccurrence[]>
    setFixedPaid(fixedId: number, month: YearMonth, paid: boolean): Promise<FixedOccurrence>
    /**
     * Unpaid occurrences that are overdue or due within `days` days from today, ordered by due date.
     * Looks at the three months before this one, this month and the next, so an unpaid month stays listed.
     */
    upcomingFixed(days: number): Promise<FixedOccurrence[]>

    /** One item per month from `from` to `to`, inclusive, oldest first, including months with no data. */
    summary(from: YearMonth, to: YearMonth): Promise<MonthSummary[]>
    /** Opens a save dialog and writes the CSV. Returns the saved path, or null when cancelled. */
    exportCsv(request: CsvExportRequest): Promise<string | null>
  }

  categories: {
    list(kind?: CategoryKind): Promise<Category[]>
    create(kind: CategoryKind, name: string): Promise<Category>
    rename(id: number, name: string): Promise<Category>
    /** Records that used it keep existing, with no category. */
    remove(id: number): Promise<void>
  }

  sites: {
    /** Newest first. */
    list(): Promise<Site[]>
    /** Starts a preview capture in the background when the site has an address. */
    create(input: SiteInput): Promise<Site>
    /** Re-captures in the background when the address changed and the preview is not an upload. */
    update(id: number, input: SiteInput): Promise<Site>
    remove(id: number): Promise<void>
    setProgress(id: number, progress: SiteProgress): Promise<Site>
    /** null clears the status. Each call is saved in the history with its date. */
    setContactStatus(id: number, status: ContactStatus | null): Promise<Site>
    /** Newest first. */
    history(id: number): Promise<StatusEvent[]>
    /** Captures the screenshot now. Resolves when finished, with previewState 'ok' or 'failed'. Never rejects for a capture failure. */
    capturePreview(id: number): Promise<Site>
    /** Opens an image dialog and uses the chosen image as the preview. Null when cancelled. */
    uploadPreview(id: number): Promise<Site | null>
    removePreview(id: number): Promise<Site>
    /** Opens a dialog to choose a local .html file. Returns its absolute path, or null. */
    pickHtmlFile(): Promise<string | null>
    /** Opens the site address (or local file) in the default browser. */
    open(id: number): Promise<void>
    /** Opens https://wa.me/<number>?text=<message> in the default browser. Does not change any status. */
    openWhatsApp(id: number, message: string): Promise<void>
  }

  settings: {
    get(): Promise<Settings>
    update(patch: SettingsPatch): Promise<Settings>
    /** Opens an image dialog, copies the image into the app folder, computes imageTone, sets mode 'imagem'. Null when cancelled. */
    chooseBackgroundImage(): Promise<Settings | null>
    /** Deletes the uploaded image and falls back to mode 'preto'. */
    removeBackgroundImage(): Promise<Settings>
  }

  data: {
    info(): Promise<DataInfo>
    openFolder(): Promise<void>
    /** Save dialog, then writes one .zip with the database and all images. Returns the path, or null when cancelled. */
    exportBackup(): Promise<string | null>
    /**
     * Open dialog, validates the file, asks for confirmation in a native dialog (current data will be replaced),
     * saves a safety copy of the current data, restores, then reloads the window.
     * Returns false when cancelled. Throws when the file is not a valid backup (nothing is changed in that case).
     */
    restoreBackup(): Promise<boolean>
    recentActivity(limit: number): Promise<ActivityItem[]>
    /** Searches sites (name, client, WhatsApp, address), lucros, despesas and despesas fixas. Empty query returns []. */
    search(query: string): Promise<SearchResult[]>
  }

  app: {
    /** Tells main which tokens are active so the native window buttons (title bar overlay) stay visible. */
    setTone(tone: Tone): Promise<void>
    /** Opens an http(s) link in the default browser (used for the About credits). */
    openExternal(url: string): Promise<void>
  }

  web: {
    status(): Promise<WebAccessStatus>
    /** Turns phone access on or off and applies the other fields. Throws when the port is taken or the password is too short. */
    configure(input: WebAccessInput): Promise<WebAccessStatus>
  }

  /** Subscribes to data changes. Returns the unsubscribe function. */
  onChanged(callback: (scope: ChangeScope) => void): () => void
}

type Groups = Exclude<keyof Api, 'onChanged'>

/** Method names per group. The preload builds window.api from this, and main must register exactly these. */
export const API_MANIFEST = {
  finance: [
    'listEntries', 'createEntry', 'updateEntry', 'deleteEntry', 'deleteInstallments',
    'listFixed', 'createFixed', 'updateFixed', 'setFixedAmount', 'deleteFixed',
    'fixedOccurrences', 'setFixedPaid', 'upcomingFixed', 'summary', 'exportCsv',
  ],
  categories: ['list', 'create', 'rename', 'remove'],
  savings: ['list', 'create', 'update', 'remove', 'deposit', 'withdraw'],
  sites: [
    'list', 'create', 'update', 'remove', 'setProgress', 'setContactStatus', 'history',
    'capturePreview', 'uploadPreview', 'removePreview', 'pickHtmlFile', 'open', 'openWhatsApp',
  ],
  settings: ['get', 'update', 'chooseBackgroundImage', 'removeBackgroundImage'],
  data: ['info', 'openFolder', 'exportBackup', 'restoreBackup', 'recentActivity', 'search'],
  app: ['setTone', 'openExternal'],
  web: ['status', 'configure'],
} as const satisfies { [G in Groups]: readonly (keyof Api[G])[] }

// Compile-time check that the manifest lists every method of every group.
type Missing = { [G in Groups]: Exclude<keyof Api[G], (typeof API_MANIFEST)[G][number]> }[Groups]
const _manifestIsComplete: Missing extends never ? true : never = true
void _manifestIsComplete

export function channelFor(group: string, method: string): string {
  return `api:${group}.${method}`
}

/** Hash routes of the four sections. */
export const ROUTES = { inicio: '#/inicio', financas: '#/financas', economias: '#/economias', sites: '#/sites', config: '#/config' } as const
