import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { contentTypeFor, mediaUrl, newMediaName, resolveMediaRequest, sniffImage } from '../../src/main/media/mediaFiles'

const media = resolve('C:/dados/media')

describe('app-media URLs', () => {
  it('round-trips a media file to its URL and back', () => {
    const url = mediaUrl('previews/site-3-abc.jpg', '1733000000000')
    expect(url).toBe('app-media://local/previews/site-3-abc.jpg?v=1733000000000')
    expect(resolveMediaRequest(media, url)).toBe(join(media, 'previews', 'site-3-abc.jpg'))
    expect(resolveMediaRequest(media, 'app-media://local/bg/fundo.webp')).toBe(join(media, 'bg', 'fundo.webp'))
  })

  it.each([
    'app-media://local/previews/../../painel.db',
    'app-media://local/previews/%2e%2e/%2e%2e/painel.db',
    'app-media://local/previews/..%2f..%2fpainel.db',
    'app-media://local/previews/..%5c..%5cpainel.db',
    'app-media://local/previews/C:%5CWindows%5Cwin.ini',
    'app-media://local/previews/a.jpg%00.txt',
    'app-media://local/../painel.db',
    'app-media://local/painel.db',
    'app-media://local/outra/a.jpg',
    'app-media://local/previews/a/b.jpg',
    'app-media://local/previews/notas.txt',
    'app-media://outro/previews/a.jpg',
    'file:///C:/dados/media/previews/a.jpg',
    'app-media://local/previews/%E0%A4%A.jpg',
  ])('blocks %s', (url) => {
    expect(resolveMediaRequest(media, url)).toBeNull()
  })

  it('serves only image content types', () => {
    expect(contentTypeFor('a.JPG')).toBe('image/jpeg')
    expect(contentTypeFor('a.png')).toBe('image/png')
    expect(contentTypeFor('a.webp')).toBe('image/webp')
    expect(contentTypeFor('a.svg')).toBeNull()
    expect(contentTypeFor('a.html')).toBeNull()
  })
})

describe('image files', () => {
  it('detects the format from the content, not the name', () => {
    expect(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe('jpg')
    expect(sniffImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe('png')
    expect(sniffImage(Buffer.from('RIFF\x1a\x00\x00\x00WEBPVP8L', 'latin1'))).toBe('webp')
    expect(sniffImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull()
    expect(sniffImage(Buffer.from('GIF89a'))).toBeNull()
    expect(sniffImage(Buffer.alloc(0))).toBeNull()
  })

  it('generates names that never come from the user', () => {
    const a = newMediaName('site-3', 'jpg')
    const b = newMediaName('site-3', 'jpg')
    expect(a).toMatch(/^site-3-[a-z0-9]+-[0-9a-f]{8}\.jpg$/)
    expect(a).not.toBe(b)
  })
})
