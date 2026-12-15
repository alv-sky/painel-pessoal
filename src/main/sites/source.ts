import { statSync } from 'node:fs'
import { extname, isAbsolute, normalize } from 'node:path'
import { fail } from '../core/errors'

/** "padaria.com.br" -> "https://padaria.com.br". Only http and https are accepted. "" stays "". */
export function normalizeUrl(input: string): string {
  const s = input.trim()
  if (s === '') return ''
  if (/\s/.test(s)) fail('O endereço não pode ter espaços.')
  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(s)
  if (!hasScheme && /^(javascript|data|file|mailto|tel|ftp|about|blob|vbscript):/i.test(s)) fail('Use um endereço que comece com http:// ou https://.')
  const withScheme = hasScheme ? s : `https://${s}`
  let url: URL
  try { url = new URL(withScheme) } catch { fail('Endereço inválido. Exemplo: https://meusite.com.br') }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') fail('Use um endereço que comece com http:// ou https://.')
  if (!url.hostname) fail('Endereço inválido. Exemplo: https://meusite.com.br')
  return withScheme
}

/** True for an http(s) URL. */
export function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value)
    return (u.protocol === 'http:' || u.protocol === 'https:') && !!u.hostname
  } catch {
    return false
  }
}

export function isHtmlPath(path: string): boolean {
  return /^\.html?$/i.test(extname(path))
}

/** Absolute path of an existing .html or .htm file. "" stays "". */
export function normalizeHtmlFile(input: string): string {
  const s = input.trim()
  if (s === '') return ''
  if (!isAbsolute(s)) fail('Escolha o arquivo HTML pelo botão de procurar.')
  if (!isHtmlPath(s)) fail('O arquivo precisa ser .html ou .htm.')
  const path = normalize(s)
  let isFile = false
  try { isFile = statSync(path).isFile() } catch { /* handled below */ }
  if (!isFile) fail('Arquivo HTML não encontrado.')
  return path
}

export function normalizeSource(type: 'url' | 'file', source: string): string {
  return type === 'url' ? normalizeUrl(source) : normalizeHtmlFile(source)
}
