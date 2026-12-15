import { existsSync } from 'node:fs'
import { DEFAULT_SETTINGS, type BackgroundMode, type Settings, type SettingsPatch, type Tone } from '@shared/contract'
import { isValidCents } from '@shared/money'
import type { Core } from '../core/core'
import { fail } from '../core/errors'
import { all, run, tx } from '../db/sql'
import { deleteMedia, mediaPath, mediaUrl } from '../media/mediaFiles'

/** What is stored for the background: the public fields plus the image file, which becomes imageUrl. */
interface StoredBackground {
  mode: BackgroundMode
  tone: 'auto' | Tone
  imageTone: Tone
  blur: number
  dim: number
  imageFile: string | null
  imageAt: string | null
}

const DEFAULT_BG: StoredBackground = { ...DEFAULT_SETTINGS.background, imageFile: null, imageAt: null }

const isInt = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max
const oneOf = <T extends string>(v: unknown, values: readonly T[]): v is T => typeof v === 'string' && (values as readonly string[]).includes(v)

/** Stored values are checked again on read; anything unexpected falls back to the default. */
function readStored(core: Core): { bg: StoredBackground; rest: Omit<Settings, 'background'> } {
  const raw = new Map(all<{ key: string; value: string }>(core.db, 'SELECT key, value FROM settings').map((r) => {
    try { return [r.key, JSON.parse(r.value) as unknown] as const } catch { return [r.key, undefined] as const }
  }))
  const b = (raw.get('background') ?? {}) as Partial<Record<keyof StoredBackground, unknown>>
  const bg: StoredBackground = {
    mode: oneOf(b.mode, ['preto', 'branco', 'imagem'] as const) ? b.mode : DEFAULT_BG.mode,
    tone: oneOf(b.tone, ['auto', 'claro', 'escuro'] as const) ? b.tone : DEFAULT_BG.tone,
    imageTone: oneOf(b.imageTone, ['claro', 'escuro'] as const) ? b.imageTone : DEFAULT_BG.imageTone,
    blur: isInt(b.blur, 0, 40) ? b.blur : DEFAULT_BG.blur,
    dim: isInt(b.dim, 0, 80) ? b.dim : DEFAULT_BG.dim,
    imageFile: typeof b.imageFile === 'string' && b.imageFile.startsWith('bg/') ? b.imageFile : null,
    imageAt: typeof b.imageAt === 'string' ? b.imageAt : null,
  }
  const template = raw.get('messageTemplate')
  const followUp = raw.get('followUpDays')
  const goal = raw.get('monthlyGoalCents')
  const cc = raw.get('defaultCountryCode')
  return {
    bg,
    rest: {
      messageTemplate: typeof template === 'string' && template.length <= 2000 ? template : DEFAULT_SETTINGS.messageTemplate,
      followUpDays: isInt(followUp, 1, 60) ? followUp : DEFAULT_SETTINGS.followUpDays,
      monthlyGoalCents: goal === null || isValidCents(goal) ? (goal as number | null) : DEFAULT_SETTINGS.monthlyGoalCents,
      defaultCountryCode: typeof cc === 'string' && /^[1-9]\d{0,2}$/.test(cc) ? cc : DEFAULT_SETTINGS.defaultCountryCode,
    },
  }
}

function hasImage(core: Core, bg: StoredBackground): bg is StoredBackground & { imageFile: string } {
  return bg.imageFile !== null && existsSync(mediaPath(core.paths.mediaDir, bg.imageFile))
}

/**
 * DEFAULT_SETTINGS with the saved values on top. imageUrl is null when no image was chosen or its file is gone;
 * imageMissing tells the two apart. The mode is reported as saved: the renderer falls back to Preto with a message.
 */
export function getSettings(core: Core): Settings {
  const { bg, rest } = readStored(core)
  const image = hasImage(core, bg)
  return {
    background: {
      mode: bg.mode,
      imageUrl: image ? mediaUrl(bg.imageFile, String(Date.parse(bg.imageAt ?? '') || 0)) : null,
      imageMissing: bg.imageFile !== null && !image,
      tone: bg.tone,
      imageTone: bg.imageTone,
      blur: bg.blur,
      dim: bg.dim,
    },
    ...rest,
  }
}

function save(core: Core, key: string, value: unknown): void {
  run(core.db, 'INSERT INTO settings (key, value) VALUES ($key, $value) ON CONFLICT (key) DO UPDATE SET value = excluded.value', { key, value: JSON.stringify(value) })
}

export function defaultCountryCode(core: Core): string {
  return readStored(core).rest.defaultCountryCode
}

/** Applies a validated patch (types and ranges are checked by the IPC schema). */
export function updateSettings(core: Core, patch: SettingsPatch): Settings {
  const { bg } = readStored(core)
  tx(core.db, () => {
    if (patch.background) {
      const defined = Object.entries(patch.background).filter(([, v]) => v !== undefined)
      const next = { ...bg, ...Object.fromEntries(defined) }
      if (patch.background.mode === 'imagem' && !hasImage(core, bg)) {
        fail(bg.imageFile ? 'A imagem de fundo não foi encontrada. Escolha outra.' : 'Escolha uma imagem de fundo primeiro.')
      }
      save(core, 'background', next)
    }
    if (patch.messageTemplate !== undefined) save(core, 'messageTemplate', patch.messageTemplate.replace(/\r\n?/g, '\n'))
    if (patch.followUpDays !== undefined) save(core, 'followUpDays', patch.followUpDays)
    if (patch.monthlyGoalCents !== undefined) save(core, 'monthlyGoalCents', patch.monthlyGoalCents)
    if (patch.defaultCountryCode !== undefined) save(core, 'defaultCountryCode', patch.defaultCountryCode)
  })
  return getSettings(core)
}

/** Uses a file already copied to media/bg as the background image and switches to mode 'imagem'. The old image file is deleted. */
export function setBackgroundImage(core: Core, file: string, imageTone: Tone): Settings {
  const { bg } = readStored(core)
  save(core, 'background', { ...bg, mode: 'imagem', imageFile: file, imageTone, imageAt: core.now().toISOString() })
  if (bg.imageFile && bg.imageFile !== file) deleteMedia(core.paths.mediaDir, bg.imageFile)
  return getSettings(core)
}

/** Deletes the image and falls back to Preto. */
export function removeBackgroundImage(core: Core): Settings {
  const { bg } = readStored(core)
  save(core, 'background', { ...bg, mode: 'preto', imageFile: null, imageAt: null, imageTone: DEFAULT_BG.imageTone })
  deleteMedia(core.paths.mediaDir, bg.imageFile)
  return getSettings(core)
}
