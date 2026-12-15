import { rmSync, writeFileSync } from 'node:fs'
import { z } from 'zod'
import { inspectImageFile } from '../../media/images'
import { mediaPath, newMediaName, toneFromLuminance } from '../../media/mediaFiles'
import { getSettings, removeBackgroundImage, setBackgroundImage, updateSettings } from '../../settings/settings'
import type { MainContext } from '../context'
import { IMAGE_FILTERS, showOpenFile } from '../dialogs'
import { settingsPatch } from '../schemas'
import type { GroupHandlers } from '../types'

export function settingsHandlers(ctx: MainContext): GroupHandlers<'settings'> {
  return {
    get: { args: z.tuple([]), run: () => getSettings(ctx.core()) },
    update: { args: z.tuple([settingsPatch]), changes: ['settings'], run: (patch) => updateSettings(ctx.core(), patch) },
    chooseBackgroundImage: {
      args: z.tuple([]),
      changes: (settings) => (settings ? ['settings'] : []),
      run: async () => {
        const file = await showOpenFile(ctx, { title: 'Escolher imagem de fundo', filters: IMAGE_FILTERS })
        if (!file) return null
        const { bytes, info } = await inspectImageFile(file)
        const core = ctx.core()
        const rel = `bg/${newMediaName('fundo', info.format)}`
        const target = mediaPath(core.paths.mediaDir, rel)
        try {
          writeFileSync(target, bytes)
          return setBackgroundImage(core, rel, toneFromLuminance(info.luminance))
        } catch (err) {
          rmSync(target, { force: true })
          throw err
        }
      },
    },
    removeBackgroundImage: { args: z.tuple([]), changes: ['settings'], run: () => removeBackgroundImage(ctx.core()) },
  }
}
