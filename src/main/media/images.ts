import { BrowserWindow, nativeImage, type NativeImage } from 'electron'
import { readFile, stat } from 'node:fs/promises'
import { fail, UserError } from '../core/errors'
import { MAX_IMAGE_BYTES, sniffImage, type ImageFormat } from './mediaFiles'

export interface ImageInfo {
  format: ImageFormat
  width: number
  height: number
  /** Average luminance 0..1 (0 = black, 1 = white). */
  luminance: number
}

const NOT_AN_IMAGE = 'Não foi possível abrir a imagem. Use um arquivo JPG, PNG ou WebP que não esteja corrompido.'

/** Average luminance of a BGRA bitmap (nativeImage.toBitmap), transparent pixels counted as black. */
function bitmapLuminance(img: NativeImage): number {
  const small = img.getSize().width > 64 ? img.resize({ width: 64, quality: 'good' }) : img
  const px = small.toBitmap()
  let sum = 0
  let n = 0
  for (let i = 0; i + 3 < px.length; i += 4) {
    sum += ((0.0722 * px[i]! + 0.7152 * px[i + 1]! + 0.2126 * px[i + 2]!) / 255) * (px[i + 3]! / 255)
    n++
  }
  return n ? sum / n : 0
}

/**
 * Chromium decodes WebP, nativeImage does not: decode it in a hidden sandboxed window
 * with its own in-memory session and read size and luminance from a 64 px copy.
 */
async function decodeWebp(bytes: Buffer): Promise<{ width: number; height: number; luminance: number }> {
  const win = new BrowserWindow({
    show: false,
    webPreferences: { partition: 'decodificar-imagem', sandbox: true, contextIsolation: true, nodeIntegration: false, disableDialogs: true, webSecurity: true },
  })
  try {
    await win.loadURL('about:blank')
    const script = `(async () => {
      const blob = await (await fetch('data:image/webp;base64,${bytes.toString('base64')}')).blob()
      const bmp = await createImageBitmap(blob)
      const scale = Math.min(1, 64 / Math.max(bmp.width, bmp.height))
      const c = new OffscreenCanvas(Math.max(1, Math.round(bmp.width * scale)), Math.max(1, Math.round(bmp.height * scale)))
      const ctx = c.getContext('2d')
      ctx.drawImage(bmp, 0, 0, c.width, c.height)
      const d = ctx.getImageData(0, 0, c.width, c.height).data
      let sum = 0
      for (let i = 0; i < d.length; i += 4) sum += ((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255) * (d[i + 3] / 255)
      return { width: bmp.width, height: bmp.height, luminance: sum / (d.length / 4) }
    })()`
    const r = (await win.webContents.executeJavaScript(script, true)) as { width: number; height: number; luminance: number }
    if (!(r.width > 0 && r.height > 0)) fail(NOT_AN_IMAGE)
    return r
  } catch (err) {
    if (err instanceof UserError) throw err
    fail(NOT_AN_IMAGE)
  } finally {
    win.destroy()
  }
}

/**
 * Reads an image chosen by the user and proves it decodes. The format comes from the content, not the name.
 * Rejects files over 25 MB, unknown formats and files that do not decode.
 */
export async function inspectImageFile(file: string): Promise<{ bytes: Buffer; info: ImageInfo }> {
  let size: number
  try { size = (await stat(file)).size } catch { fail('Arquivo não encontrado.') }
  if (size === 0) fail(NOT_AN_IMAGE)
  if (size > MAX_IMAGE_BYTES) fail('A imagem é grande demais. O limite é 25 MB.')
  const bytes = await readFile(file)
  const format = sniffImage(bytes)
  if (!format) fail('Formato não suportado. Use JPG, PNG ou WebP.')
  if (format === 'webp') return { bytes, info: { format, ...(await decodeWebp(bytes)) } }
  const img = nativeImage.createFromBuffer(bytes)
  if (img.isEmpty()) fail(NOT_AN_IMAGE)
  const { width, height } = img.getSize()
  return { bytes, info: { format, width, height, luminance: bitmapLuminance(img) } }
}
