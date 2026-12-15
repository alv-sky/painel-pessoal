import { z } from 'zod'
import type { MainContext } from '../context'
import type { GroupHandlers } from '../types'

const input = z.object({
  enabled: z.boolean(),
  password: z.string().max(200, 'A senha pode ter no máximo 200 caracteres.').optional(),
  port: z.number().int().optional(),
  startWithWindows: z.boolean().optional(),
})

export function webHandlers(ctx: MainContext): GroupHandlers<'web'> {
  return {
    status: { args: z.tuple([]), run: () => ctx.web.status() },
    configure: { args: z.tuple([input]), run: (value) => ctx.web.configure(value) },
  }
}
