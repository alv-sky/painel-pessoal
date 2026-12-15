import { shell } from 'electron'
import { z } from 'zod'
import { fail } from '../../core/errors'
import { isHttpUrl } from '../../sites/source'
import type { MainContext } from '../context'
import { externalUrl, tone } from '../schemas'
import type { GroupHandlers } from '../types'

export function appHandlers(ctx: MainContext): GroupHandlers<'app'> {
  return {
    setTone: { args: z.tuple([tone]), run: (t) => ctx.setTone(t) },
    openExternal: {
      args: z.tuple([externalUrl]),
      run: async (url) => {
        if (!isHttpUrl(url)) fail('Só é possível abrir links http ou https.')
        await shell.openExternal(url)
      },
    },
  }
}
