import { randomBytes } from 'node:crypto'
import { rmSync } from 'node:fs'
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path'

/** Images reach the renderer as app-media://local/<folder>/<file>?v=<version>. */
export const MEDIA_SCHEME = 'app-media'
const MEDIA_HOST = 'local'
const FOLDERS = new Set(['previews', 'bg'])

export type ImageFormat = 'jpg' | 'png' | 'webp'

const CONTENT_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
}

/** `rel` is relative to the media folder with forward slashes, for example "previews/site-3-x.jpg". */
export function mediaUrl(rel: string, version: string): string {
  const path = rel.split('/').map(encodeURIComponent).join('/')
  return `${MEDIA_SCHEME}://${MEDIA_HOST}/${path}?v=${encodeURIComponent(version)}`
}

export function contentTypeFor(file: string): string | null {
  return CONTENT_TYPES[extname(file).toLowerCase()] ?? null
}

/**
 * Absolute path inside the media folder for an app-media:// URL, or null when the URL is malformed,
 * points outside the media folder or is not an image we serve.
 */
export function resolveMediaRequest(mediaDir: string, url: string): string | null {
  let parsed: URL
  try { parsed = new URL(url) } catch { return null }
  if (parsed.protocol !== `${MEDIA_SCHEME}:` || parsed.hostname !== MEDIA_HOST) return null
  let segments: string[]
  try { segments = parsed.pathname.split('/').filter(Boolean).map(decodeURIComponent) } catch { return null }
  if (segments.length !== 2 || !FOLDERS.has(segments[0]!)) return null
  const name = segments[1]!
  if (name === '.' || name === '..' || /[\\/:\0]/.test(name)) return null
  if (!contentTypeFor(name)) return null
  const root = resolve(mediaDir)
  const full = resolve(root, segments[0]!, name)
  const rel = relative(root, full)
  if (!rel || rel.startsWith('..') || isAbsolute(rel) || rel.split(sep)[0] !== segments[0]) return null
  return full
}

/** A fresh file name that never comes from user input, for example "site-3-m4k2x1-9f3a1c2b.jpg". */
export function newMediaName(prefix: string, format: ImageFormat): string {
  return `${prefix}-${Date.now().toString(36)}-${randomBytes(4).toString('hex')}.${format}`
}

/** Removes a media file given its relative path. Missing files are fine. */
export function deleteMedia(mediaDir: string, rel: string | null): void {
  if (!rel) return
  const full = resolve(mediaDir, rel)
  const r = relative(resolve(mediaDir), full)
  if (!r || r.startsWith('..') || isAbsolute(r)) return
  try { rmSync(full, { force: true }) } catch { /* in use or already gone; it is only an orphan file */ }
}

export function mediaPath(mediaDir: string, rel: string): string {
  return join(mediaDir, ...rel.split('/'))
}

/** Detects the format from the file content, never from its name. */
export function sniffImage(bytes: Uint8Array): ImageFormat | null {
  const b = bytes
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'png'
  if (b.length >= 12 && String.fromCharCode(...b.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...b.subarray(8, 12)) === 'WEBP') return 'webp'
  return null
}

export const MAX_IMAGE_BYTES = 25 * 1024 * 1024

/** 'claro' (bright image, use light tokens with dark text) when the average luminance (0..1) is high. */
export function toneFromLuminance(luminance: number): 'claro' | 'escuro' {
  return luminance >= 0.6 ? 'claro' : 'escuro'
}
