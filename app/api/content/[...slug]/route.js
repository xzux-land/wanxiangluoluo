import { sessionCookie, canPublish } from '../../../../lib/operator.mjs'
import { connect, check } from '../../../../lib/business.mjs'
import { library, prepare, prepareBatch, MB } from '../../../../lib/content.mjs'
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
}
const json = (data, status = 200) => Response.json(data, { status, headers })
let db
async function handle(req, { params }) {
  try {
    db ??= connect()
    const lib = library(db)
    const { slug } = await params
    const [action, id, slot] = slug
    const env = process.env
    const origin = env.SITE_ORIGIN || req.nextUrl.origin
    const demo =
      env.NODE_ENV === 'development' &&
      env.WECHAT_PREVIEW === '1' &&
      /^http:\/\/127\.0\.0\.1:\d+$/.test(origin)
    const cookie = sessionCookie(origin.startsWith('https://'))
    const session = req.cookies.get(cookie)?.value
    const user = () => session && db.auth.read(session, demo ? 'demo' : 'web')
    const uid = user()
    const internal = canPublish(uid, demo ? 'demo' : 'web', db.sql)
    if (req.method === 'GET') {
      if (action === 'feed' && ['gallery', 'studio'].includes(id)) return json(lib.list(id))
      if (action === 'image' && /^[0-5]$/.test(slot))
        return new Response(lib.asset(id, slot, internal), {
          headers: { ...headers, 'Content-Type': 'image/webp' },
        })
    }
    check(uid, 401, '请先登录运营账号')
    check(internal, 403, '此账号没有内容管理权限')
    if (req.method === 'GET') {
      if (action === 'manage') return json(lib.list(null, true))
      if (action === 'package' && /^pub-[a-f0-9-]+$/.test(id))
        return new Response(lib.asset(id, 'package', true), {
          headers: {
            ...headers,
            'Content-Type': 'application/zip',
            'Content-Disposition': 'attachment; filename="' + id + '.zip"',
          },
        })
      check(false, 404)
    }
    check(req.headers.get('origin') === origin, 403)
    db.limit('publish:' + uid, 30)
    check(['save', 'batch', 'publish', 'hide', 'discard'].includes(action))
    let input
    if (action === 'save' || action === 'batch') {
      const size = Number(req.headers.get('content-length'))
      check(size > 0 && size <= 100 * MB, 413, '单次提交总大小须在 100 MB 内')
      const form = await req.formData().catch(() => null)
      check(form)
      input = action === 'batch' ? await prepareBatch(form) : await prepare(form)
    } else {
      check(Number(req.headers.get('content-length')) <= 1024)
      input = await req.json().catch(() => null)
      check(input?.version)
    }
    check(user() === uid, 401)
    check(canPublish(uid, demo ? 'demo' : 'web', db.sql), 403)
    if (action === 'batch') return json(lib.batch(uid, input))
    return json(lib.change(action, id, uid, input))
  } catch (e) {
    return json({ error: e.status ? e.message : '服务暂时不可用，请重新尝试' }, e.status || 500)
  }
}
export { handle as GET, handle as POST }
