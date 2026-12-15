import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, resolveTone } from '@shared/contract'
import { run } from '../../src/main/db/sql'
import { mediaPath, toneFromLuminance } from '../../src/main/media/mediaFiles'
import { defaultCountryCode, getSettings, removeBackgroundImage, setBackgroundImage, updateSettings } from '../../src/main/settings/settings'
import { makeStore } from './helpers'

let t: ReturnType<typeof makeStore>
beforeEach(() => { t = makeStore() })
afterEach(() => t.cleanup())

describe('settings', () => {
  it('starts with the defaults', () => {
    expect(getSettings(t.core)).toEqual(DEFAULT_SETTINGS)
  })

  it('merges a patch over the saved values and keeps the rest', () => {
    updateSettings(t.core, { background: { mode: 'branco', blur: 12 } })
    const s = updateSettings(t.core, { followUpDays: 5, monthlyGoalCents: 500000, defaultCountryCode: '351', messageTemplate: 'Oi {cliente}\r\nTudo bem?' })
    expect(s.background).toEqual({ ...DEFAULT_SETTINGS.background, mode: 'branco', blur: 12 })
    expect(s).toMatchObject({ followUpDays: 5, monthlyGoalCents: 500000, defaultCountryCode: '351', messageTemplate: 'Oi {cliente}\nTudo bem?' })
    expect(defaultCountryCode(t.core)).toBe('351')
    expect(updateSettings(t.core, { monthlyGoalCents: null }).monthlyGoalCents).toBeNull()
    expect(updateSettings(t.core, { background: { mode: undefined, dim: 40 } }).background).toMatchObject({ mode: 'branco', dim: 40 })
  })

  it('ignores corrupt stored values', () => {
    run(t.core.db, "INSERT INTO settings (key, value) VALUES ('followUpDays', '999'), ('background', '{\"mode\":\"rosa\",\"blur\":-3}'), ('monthlyGoalCents', 'oops')")
    const s = getSettings(t.core)
    expect(s.followUpDays).toBe(3)
    expect(s.background.mode).toBe('preto')
    expect(s.background.blur).toBe(0)
    expect(s.monthlyGoalCents).toBeNull()
  })

  it('needs an image before mode imagem, then uses it until removed', () => {
    expect(() => updateSettings(t.core, { background: { mode: 'imagem' } })).toThrow('Escolha uma imagem de fundo primeiro.')
    const file = mediaPath(t.core.paths.mediaDir, 'bg/fundo-1.jpg')
    writeFileSync(file, 'jpg')
    const s = setBackgroundImage(t.core, 'bg/fundo-1.jpg', 'claro')
    expect(s.background).toMatchObject({ mode: 'imagem', imageTone: 'claro', tone: 'auto' })
    expect(s.background.imageUrl).toMatch(/^app-media:\/\/local\/bg\/fundo-1\.jpg\?v=\d+$/)
    expect(resolveTone(s.background)).toBe('claro')

    updateSettings(t.core, { background: { mode: 'preto' } })
    expect(updateSettings(t.core, { background: { mode: 'imagem', tone: 'escuro' } }).background.mode).toBe('imagem')

    writeFileSync(mediaPath(t.core.paths.mediaDir, 'bg/fundo-2.png'), 'png')
    setBackgroundImage(t.core, 'bg/fundo-2.png', 'escuro')
    expect(existsSync(file)).toBe(false)

    const removed = removeBackgroundImage(t.core)
    expect(removed.background).toMatchObject({ mode: 'preto', imageUrl: null })
    expect(existsSync(mediaPath(t.core.paths.mediaDir, 'bg/fundo-2.png'))).toBe(false)
  })

  it('reports a missing image file as missing, so the renderer can fall back to Preto and say why', () => {
    writeFileSync(mediaPath(t.core.paths.mediaDir, 'bg/f.jpg'), 'jpg')
    const chosen = setBackgroundImage(t.core, 'bg/f.jpg', 'claro')
    expect(chosen.background.imageMissing).toBe(false)
    rmSync(mediaPath(t.core.paths.mediaDir, 'bg/f.jpg'))
    const s = getSettings(t.core)
    expect(s.background).toMatchObject({ mode: 'imagem', imageUrl: null, imageMissing: true })
    expect(resolveTone(s.background)).toBe('escuro')
    expect(updateSettings(t.core, { background: { blur: 5 } }).background.blur).toBe(5)

    // The fallback to Preto keeps telling Configurações that the chosen image is gone.
    expect(updateSettings(t.core, { background: { mode: 'preto' } }).background).toMatchObject({ mode: 'preto', imageMissing: true })
    expect(() => updateSettings(t.core, { background: { mode: 'imagem' } })).toThrow('A imagem de fundo não foi encontrada. Escolha outra.')

    writeFileSync(mediaPath(t.core.paths.mediaDir, 'bg/g.jpg'), 'jpg')
    expect(setBackgroundImage(t.core, 'bg/g.jpg', 'escuro').background).toMatchObject({ mode: 'imagem', imageMissing: false })
    rmSync(mediaPath(t.core.paths.mediaDir, 'bg/g.jpg'))
    expect(removeBackgroundImage(t.core).background).toMatchObject({ mode: 'preto', imageUrl: null, imageMissing: false })
  })

  it('picks light tokens only for bright images', () => {
    expect(toneFromLuminance(0.9)).toBe('claro')
    expect(toneFromLuminance(0.6)).toBe('claro')
    expect(toneFromLuminance(0.45)).toBe('escuro')
    expect(toneFromLuminance(0)).toBe('escuro')
  })
})
