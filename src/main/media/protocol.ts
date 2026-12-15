import { protocol } from 'electron'
import { readFile } from 'node:fs/promises'
import { contentTypeFor, MEDIA_SCHEME, resolveMediaRequest } from './mediaFiles'

/** Must run before the app is ready. */
export function registerMediaScheme(): void {
  protocol.registerSchemesAsPrivileged([{ scheme: MEDIA_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }])
}

/** Serves images from the media folder only. Anything else (other folders, "..", other file types) is a 404. */
export function handleMediaProtocol(mediaDir: () => string): void {
  protocol.handle(MEDIA_SCHEME, async (request) => {
    if (request.method !== 'GET') return new Response(null, { status: 405 })
    const file = resolveMediaRequest(mediaDir(), request.url)
    if (!file) return new Response(null, { status: 404 })
    try {
      const data = await readFile(file)
      return new Response(new Uint8Array(data), {
        headers: { 'content-type': contentTypeFor(file)!, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' },
      })
    } catch {
      return new Response(null, { status: 404 })
    }
  })
}
