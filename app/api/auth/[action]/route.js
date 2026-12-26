import { sessionCookie, canPublish } from '../../../../lib/operator.mjs'
import { NextResponse } from 'next/server.js'
import { randomUUID } from 'node:crypto'
import { connect } from '../../../../lib/business.mjs'
import { ttl } from '../../../../lib/auth.mjs'

export const runtime = 'nodejs'
const env = process.env
const pages = new Set([
  '/',
  '/frame',
  '/gallery',
  '/my',
  '/living',
  '/studio',
  '/hall',
  '/shop',
  '/atelier',
  '/center',
  '/operations',
])
const headers = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' }
const json = (data, status = 200) => NextResponse.json(data, { status, headers })
const redirect = (url) => NextResponse.redirect(url, { status: 303, headers })
let database
function auth() {
  database ??= connect()
  return database.auth
}

async function exchange(mini, code) {
  const endpoint = mini ? 'sns/jscode2session' : 'sns/oauth2/access_token'
  const params = new URLSearchParams({
    appid: mini ? env.WECHAT_MINI_ID : env.WECHAT_WEB_ID,
    secret: mini ? env.WECHAT_MINI_SECRET : env.WECHAT_WEB_SECRET,
    [mini ? 'js_code' : 'code']: code,
    grant_type: 'authorization_code',
  })
  const res = await fetch('https://api.weixin.qq.com/' + endpoint + '?' + params, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
    redirect: 'error',
  })
  if (!res.ok) throw Error('Exchange failed')
  const data = await res.json()
  if (data.errcode || !data.openid || !(mini ? data.session_key : data.access_token))
    throw Error('Invalid code')
  return { openid: data.openid, unionid: data.unionid }
}

async function handle(req, { params }) {
  const { action } = await params
  const get = req.method === 'GET'
  const origin = env.SITE_ORIGIN || req.nextUrl.origin
  const secure = origin.startsWith('https://')
  const web = !!(
    env.SITE_ORIGIN &&
    secure &&
    env.WECHAT_WEB_ID &&
    env.WECHAT_WEB_SECRET &&
    env.WECHAT_PLATFORM
  )
  const preview =
    !web &&
    env.NODE_ENV === 'development' &&
    env.WECHAT_PREVIEW === '1' &&
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
  const cookie = sessionCookie(secure)
  const old = req.cookies.get(cookie)?.value || ''
  const options = { secure, httpOnly: true, sameSite: 'lax', path: '/' }
  const channel = preview ? 'demo' : 'web'
  const query = req.nextUrl.searchParams
  const back = (path, msg) => redirect(new URL(path + '?auth=' + msg, origin))
  function finish(path, identity) {
    const result = auth().login(
      channel,
      preview ? 'demo' : env.WECHAT_WEB_ID,
      preview ? 'demo' : env.WECHAT_PLATFORM,
      identity,
      old,
    )
    const res = back(path, result.created ? 'welcome' : 'success')
    res.cookies.set(cookie, result.key, { ...options, maxAge: ttl })
    return res
  }
  try {
    if (['start', 'mini', 'callback'].includes(action)) {
      auth()
      database.limit(
        'login:' + (env.TRUST_PROXY === '1' ? req.headers.get('x-real-ip') || 'global' : 'global'),
        env.TRUST_PROXY === '1' ? 30 : 300,
      )
    }
    const bearer = req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
    if (get && action === 'session') {
      const uid = bearer ? auth().read(bearer, 'mini') : old && auth().read(old, channel)
      return json({
        uid: uid || null,
        publisher: canPublish(uid, bearer ? 'mini' : channel, database?.sql),
        mode: web ? 'wechat' : preview ? 'demo' : 'disabled',
      })
    }
    if (!get && action === 'mini') {
      if (!(env.WECHAT_MINI_ID && env.WECHAT_MINI_SECRET && env.WECHAT_PLATFORM && secure))
        return json({ error: 'disabled' }, 503)
      const { code } = await req.json()
      if (typeof code !== 'string' || !code || code.length > 256) return json({ error: 'invalid_code' }, 400)
      const identity = await exchange(true, code)
      const { key, uid, created } = auth().login(
        'mini',
        env.WECHAT_MINI_ID,
        env.WECHAT_PLATFORM,
        identity,
        bearer,
      )
      return json({ token: key, expiresIn: ttl, uid, created })
    }
    if (!get && action === 'logout' && bearer) {
      auth().revoke(bearer, 'mini')
      return json({ ok: true })
    }
    if (!get && req.headers.get('origin') !== origin) return json({ error: 'origin' }, 403)
    if (!get && action === 'logout') {
      if (old) auth().revoke(old, channel)
      const res = json({ ok: true })
      res.cookies.set(cookie, '', { ...options, maxAge: 0 })
      return res
    }
    if (!get && action === 'start' && (web || preview)) {
      const path = pages.has(query.get('from')) ? query.get('from') : '/'
      if (preview) {
        const existing = req.cookies.get('pix_demo')?.value
        const demoId = /^[a-f0-9-]{36}$/.test(existing || '') ? existing : randomUUID()
        const res = finish(path, { openid: demoId })
        res.cookies.set('pix_demo', demoId, { ...options, maxAge: ttl })
        return res
      }
      const state = auth().start(path)
      const url = new URL('https://open.weixin.qq.com/connect/qrconnect')
      url.search = new URLSearchParams({
        appid: env.WECHAT_WEB_ID,
        redirect_uri: origin + '/api/auth/callback',
        response_type: 'code',
        scope: 'snsapi_login',
        state,
      })
      url.hash = 'wechat_redirect'
      const res = redirect(url)
      res.cookies.set('pix_state', state, { ...options, maxAge: 300 })
      return res
    }
    if (get && web && action === 'callback') {
      const state = query.get('state')
      if (!state || req.cookies.get('pix_state')?.value !== state) return back('/', 'expired')
      const path = auth().consume(state)
      if (!path) return back('/', 'expired')
      const code = query.get('code')
      if (!code) return back(path, 'cancelled')
      const res = finish(path, await exchange(false, code))
      res.cookies.set('pix_state', '', { ...options, maxAge: 0 })
      return res
    }
    return json({ error: 'unavailable' }, 404)
  } catch (err) {
    if (err.status === 429) return json({ error: 'too_many_requests' }, 429)
    if (action === 'callback' || action === 'start') return back('/', 'failed')
    return json({ error: 'auth_failed' }, 503)
  }
}
export { handle as GET, handle as POST }
