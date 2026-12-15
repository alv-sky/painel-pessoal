import { mkdtempSync, rmSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { inspectImageFile } from '../../src/main/media/images'

// nativeImage only exists inside Electron; here it decodes nothing, so a PNG header with garbage behind it is "corrupt".
vi.mock('electron', () => ({
  BrowserWindow: class {},
  nativeImage: { createFromBuffer: () => ({ isEmpty: () => true, getSize: () => ({ width: 0, height: 0 }) }) },
}))

let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'painel-img-')) })
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const file = (name: string, bytes: Buffer | string) => {
  const p = join(dir, name)
  writeFileSync(p, bytes)
  return p
}

describe('inspectImageFile', () => {
  it('rejects files over 25 MB before reading them', async () => {
    const big = file('grande.jpg', Buffer.from([0xff, 0xd8, 0xff]))
    truncateSync(big, 25 * 1024 * 1024 + 1)
    await expect(inspectImageFile(big)).rejects.toThrow('A imagem é grande demais. O limite é 25 MB.')
  })

  it('rejects formats other than JPG, PNG and WebP whatever the extension says', async () => {
    await expect(inspectImageFile(file('foto.png', 'GIF89a....'))).rejects.toThrow('Formato não suportado. Use JPG, PNG ou WebP.')
    await expect(inspectImageFile(file('foto.jpg', '<svg xmlns="http://www.w3.org/2000/svg"/>'))).rejects.toThrow('Formato não suportado')
  })

  it('rejects empty, missing and undecodable files', async () => {
    await expect(inspectImageFile(file('vazio.png', ''))).rejects.toThrow('Não foi possível abrir a imagem')
    await expect(inspectImageFile(join(dir, 'nao-existe.png'))).rejects.toThrow('Arquivo não encontrado.')
    const corrupt = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('lixo')])
    await expect(inspectImageFile(file('quebrada.png', corrupt))).rejects.toThrow('Não foi possível abrir a imagem')
  })
})
