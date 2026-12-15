import { z } from 'zod'
import { CONTACT_STATUSES, MAX_INSTALLMENTS } from '@shared/contract'
import { isISODate, isYearMonth, monthsBetween } from '@shared/dates'
import { isValidCents } from '@shared/money'

/** Arguments of every IPC call are checked here, in main. Messages are pt-BR; anything without its own message says "Dados inválidos." */
z.config({ customError: () => 'Dados inválidos.' })

export const id = z.number().int().positive()
export const isoDate = z.string().refine(isISODate, 'Data inválida.')
export const yearMonth = z.string().refine(isYearMonth, 'Mês inválido.')
export const cents = z.number().refine(isValidCents, 'Informe um valor maior que zero.')
const optionalCents = z.number().refine(isValidCents, 'Informe um valor maior que zero ou deixe em branco.').nullable()
const required = (message: string, max: number, tooLong: string) => z.string().trim().min(1, message).max(max, tooLong)
const notes = z.string().max(5000, 'As observações podem ter no máximo 5000 caracteres.')

export const categoryKind = z.enum(['lucro', 'despesa', 'fixa'])
export const categoryName = required('Informe o nome da categoria.', 60, 'O nome da categoria pode ter no máximo 60 caracteres.')

export const entryFilter = z.object({
  kind: z.enum(['lucro', 'despesa']).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  categoryId: id.optional(),
  text: z.string().max(200, 'Texto de busca muito longo.').optional(),
})

export const entryInput = z.object({
  kind: z.enum(['lucro', 'despesa']),
  description: required('Informe a descrição.', 200, 'A descrição pode ter no máximo 200 caracteres.'),
  amountCents: cents,
  date: isoDate,
  categoryId: id.nullable(),
  siteId: id.nullable(),
  paymentMethod: z.enum(['pix', 'cartao']).nullable().optional(),
  installments: z.number().int().min(1).max(MAX_INSTALLMENTS, `No máximo ${MAX_INSTALLMENTS} parcelas.`).optional(),
  notes,
})

const fixedFields = {
  name: required('Informe o nome da despesa fixa.', 120, 'O nome pode ter no máximo 120 caracteres.'),
  dueDay: z.number().int('O dia de vencimento deve ser de 1 a 31.').min(1, 'O dia de vencimento deve ser de 1 a 31.').max(31, 'O dia de vencimento deve ser de 1 a 31.'),
  categoryId: id.nullable(),
  startMonth: yearMonth,
  endMonth: yearMonth.nullable(),
  notes,
}
const endAfterStart = (v: { startMonth: string; endMonth: string | null }) => v.endMonth === null || v.endMonth >= v.startMonth
const END_BEFORE_START = { message: 'O mês final não pode ser antes do mês de início.', path: ['endMonth'] }

export const fixedInput = z.object({ ...fixedFields, amountCents: cents }).refine(endAfterStart, END_BEFORE_START)
export const fixedUpdate = z.object(fixedFields).refine(endAfterStart, END_BEFORE_START)

export const fixedFilter = z.object({
  categoryId: id.optional(),
  text: z.string().max(200, 'Texto de busca muito longo.').optional(),
})

export const summaryRange = z.tuple([yearMonth, yearMonth]).refine(([from, to]) => from <= to, 'O mês inicial deve vir antes do final.')
  .refine(([from, to]) => monthsBetween(from, to).length <= 240, 'Escolha um período de no máximo 20 anos.')

export const csvRequest = z.discriminatedUnion('type', [
  z.object({ type: z.enum(['lucros', 'despesas']), filter: entryFilter }),
  z.object({ type: z.literal('fixas'), month: yearMonth, filter: fixedFilter.optional() }),
])

export const siteInput = z.object({
  name: required('Informe o nome do site.', 120, 'O nome do site pode ter no máximo 120 caracteres.'),
  sourceType: z.enum(['url', 'file']),
  source: z.string().max(2048, 'O endereço é longo demais.'),
  projectFolder: z.string().max(120, 'O nome da pasta é longo demais.').optional(),
  clientName: z.string().max(120, 'O nome do cliente pode ter no máximo 120 caracteres.'),
  whatsapp: z.string().max(40, 'Número de WhatsApp inválido.'),
  priceCents: optionalCents,
  deliveryDate: isoDate.nullable(),
  notes,
  progress: z.enum(['em_desenvolvimento', 'concluido']),
})

export const siteProgress = z.enum(['em_desenvolvimento', 'concluido'])
export const contactStatus = z.enum(CONTACT_STATUSES).nullable()
export const whatsappMessage = z.string().max(4000, 'A mensagem pode ter no máximo 4000 caracteres.')

export const settingsPatch = z.object({
  background: z.object({
    mode: z.enum(['preto', 'branco', 'imagem']).optional(),
    tone: z.enum(['auto', 'claro', 'escuro']).optional(),
    blur: z.number().int().min(0, 'O desfoque vai de 0 a 40.').max(40, 'O desfoque vai de 0 a 40.').optional(),
    dim: z.number().int().min(0, 'O escurecimento vai de 0 a 80%.').max(80, 'O escurecimento vai de 0 a 80%.').optional(),
  }).optional(),
  messageTemplate: z.string().max(2000, 'A mensagem padrão pode ter no máximo 2000 caracteres.').optional(),
  followUpDays: z.number().int().min(1, 'O acompanhamento vai de 1 a 60 dias.').max(60, 'O acompanhamento vai de 1 a 60 dias.').optional(),
  monthlyGoalCents: optionalCents.optional(),
  defaultCountryCode: z.string().trim().transform((s) => s.replace(/^\+/, ''))
    .pipe(z.string().regex(/^[1-9]\d{0,2}$/, 'O código do país deve ter de 1 a 3 dígitos, por exemplo 55.')).optional(),
})

export const tone = z.enum(['claro', 'escuro'])
export const externalUrl = z.string().max(2048)
export const activityLimit = z.number().int().min(1).max(100)
export const searchQuery = z.string().max(200, 'Texto de busca muito longo.')
export const upcomingDays = z.number().int().min(0).max(62)

/** First message of a failed parse, for the user. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message || 'Dados inválidos.'
}

export const savingInput = z.object({
  name: required('Informe o nome (ex.: Poupança, Reserva).', 60, 'O nome pode ter no máximo 60 caracteres.'),
  amountCents: cents,
  notes: z.string().max(500, 'A observação pode ter no máximo 500 caracteres.'),
})

/** Editing may keep or set 0 (a saving emptied by a full withdrawal). */
export const savingUpdate = savingInput.extend({ amountCents: z.number().refine((v) => v === 0 || isValidCents(v), 'Informe um valor maior ou igual a zero.') })

export const savingMove = z.object({ amountCents: cents, date: isoDate })
