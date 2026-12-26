import { sessionCookie } from '../../../lib/operator.mjs'
import sharp from 'sharp'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { connect, check } from '../../../lib/business.mjs'

export const runtime = 'nodejs'
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}
let db
async function payload(req, max) {
  const chunks = []
  let size = 0
  if (req.body)
    for await (const part of req.body) {
      size += part.length
      check(size <= max, 413, '文件或请求过大')
      chunks.push(part)
    }
  return Buffer.concat(chunks)
}
async function handler(req, { params }) {
  try {
    const parts = (await params).path
    check(
      parts.every((x) => /^[\w-]+$/.test(x)),
      404,
    )
    const path = parts.join('/'),
      method = req.method
    const origin = process.env.SITE_ORIGIN || req.nextUrl.origin
    const preview =
      process.env.NODE_ENV === 'development' &&
      process.env.WECHAT_PREVIEW === '1' &&
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    const bearer = req.headers.get('authorization')
    const channel = bearer ? 'mini' : preview ? 'demo' : 'web'
    const session = bearer
      ? bearer.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
      : req.cookies.get(sessionCookie(origin.startsWith('https://')))?.value
    const device = path === 'devices/sync' ? req.headers.get('x-device-token') : null
    if (method !== 'GET' && !bearer && !device) check(req.headers.get('origin') === origin, 403)
    db ??= connect()
    const uid = session && db.auth.read(session, channel)
    if (bearer) check(uid, 401)
    if (method !== 'GET') {
      check(uid || device, 401, '请先登录')
      db.limit('write:' + (uid || 'device'), 120)
    }
    const admin =
      !!uid && channel === 'web' && (process.env.ADMIN_UIDS || '').split(',').some((id) => id.trim() === uid)
    let body = {},
      media
    if (path === 'uploads' && method === 'POST') {
      const bytes = await payload(req, 15 * 1024 * 1024)
      try {
        const img = sharp(bytes, { limitInputPixels: 36000000 })
        check(['jpeg', 'png', 'webp'].includes((await img.metadata()).format))
        media = await img
          .rotate()
          .resize(2560, 2560, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 88 })
          .toBuffer()
      } catch {
        check(false, 400, '请使用有效的 JPG、PNG 或 WebP 图片（最多 3600 万像素）')
      }
    } else if (method !== 'GET') {
      const raw = await payload(req, 256 * 1024)
      try {
        if (raw.length) body = JSON.parse(raw.toString())
      } catch {
        check(false)
      }
      check(body && typeof body === 'object' && !Array.isArray(body))
    }
    if (admin && method === 'PATCH' && /^admin\/stock\/s[1-4]$/.test(path) && body.enabled)
      check(
        existsSync(join(process.env.PRIVATE_FILES || '.data/files', parts[2] + '.zip')),
        409,
        '请先放置已授权的交付文件',
      )
    if (uid) check(db.auth.read(session, channel) === uid, 401)
    const result = db.execute({
      uid,
      channel,
      admin,
      path,
      body,
      media,
      device,
      method,
      key: req.headers.get('idempotency-key'),
      query: Object.fromEntries(req.nextUrl.searchParams),
    })
    if (result.binary)
      return new Response(result.binary, {
        headers: { ...headers, 'Content-Type': 'image/webp', 'Cross-Origin-Resource-Policy': 'same-origin' },
      })
    if (result.download) {
      const file =
        result.packageBytes ||
        (await readFile(join(process.env.PRIVATE_FILES || '.data/files', result.download + '.zip')).catch(
          () => null,
        ))
      check(file, 404, '资源文件尚未上架')
      return new Response(file, {
        headers: {
          ...headers,
          'Content-Type': 'application/zip',
          'Content-Disposition': 'attachment; filename="' + result.download + '.zip"',
        },
      })
    }
    return Response.json(result, { headers })
  } catch (e) {
    const status = Number.isInteger(e.status) ? e.status : 500
    return Response.json(
      { error: status === 500 ? '服务暂时不可用，请稍后重试' : e.message },
      { status, headers },
    )
  }
}
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE }
