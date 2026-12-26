import assert from 'node:assert/strict'
import { NextRequest } from 'next/server.js'
import { openAuth } from '../lib/auth.mjs'
const origin = 'https://pix.example'
Object.assign(process.env, {
  SITE_ORIGIN: origin,
  AUTH_DB: ':memory:',
  WECHAT_WEB_ID: 'web',
  WECHAT_WEB_SECRET: 'secret',
  WECHAT_MINI_ID: 'mini',
  WECHAT_MINI_SECRET: 'mini_secret',
  WECHAT_PLATFORM: 'studio',
})
const { GET, POST } = await import('../app/api/auth/[action]/route.js')
const call = (action, method = 'GET', params = '', headers = {}, body) =>
  (method === 'GET' ? GET : POST)(
    new NextRequest(origin + '/api/auth/' + action + params, {
      method,
      headers: { origin, ...headers },
      body,
    }),
    { params: Promise.resolve({ action }) },
  )
let count = 0
global.fetch = async (url) => {
  count++
  const mini = url.includes('jscode2session')
  return Response.json({
    openid: mini ? 'mini-open' : 'web-open',
    unionid: 'same',
    [mini ? 'session_key' : 'access_token']: 'private',
  })
}
assert.equal((await call('start', 'POST', '', { origin: 'https://external.example' })).status, 403)
const start = await call('start', 'POST', '?from=/my')
const url = new URL(start.headers.get('location'))
assert.equal(url.host, 'open.weixin.qq.com')
assert.equal(url.searchParams.get('redirect_uri'), origin + '/api/auth/callback')
const state = url.searchParams.get('state')
const callback = (key) => call('callback', 'GET', '?code=abc&state=' + state, { cookie: 'pix_state=' + key })
assert.match((await callback('bad')).headers.get('location'), /expired/)
assert.equal(count, 0)
const result = await callback(state)
assert.equal(result.headers.get('location'), origin + '/my?auth=welcome')
assert.match((await callback(state)).headers.get('location'), /expired/)
assert.equal(count, 1)
const session = result.cookies.get('__Host-pix_session')
assert.ok(session.secure && session.httpOnly)
const browser = { cookie: session.name + '=' + session.value }
const read = async (headers) => (await (await call('session', 'GET', '', headers)).json()).uid
const uid = await read(browser)
assert.ok(uid)
const mini = await (await call('mini', 'POST', '', {}, JSON.stringify({ code: 'abc' }))).json()
assert.equal(mini.uid, uid)
assert.equal(mini.created, false)
assert.ok(!JSON.stringify(mini).includes('private'))
const mobile = { authorization: 'Bearer ' + mini.token }
assert.equal(await read(mobile), uid)
assert.equal(await read({ authorization: 'Bearer ' + session.value }), null)
await call('logout', 'POST', '', browser)
assert.equal(await read(browser), null)
assert.equal(await read(mobile), uid)
await call('logout', 'POST', '', mobile)
assert.equal(await read(mobile), null)
const db = openAuth(':memory:')
const a = db.login('web', 'web', 'p', { openid: 'a' })
const b = db.login('mini', 'mini', 'p', { openid: 'a', unionid: 'shared' })
assert.notEqual(a.uid, b.uid)
assert.throws(() => db.login('web', 'web', 'p', { openid: 'a', unionid: 'shared' }), /conflict/)
assert.equal(db.login('web', 'web', 'p', { openid: 'a' }).uid, a.uid)
const now = Date.now
const key = db.start('/my')
Date.now = () => now() + 301000
assert.equal(db.consume(key), undefined)
Date.now = now
db.close()
console.log('Mock WeChat, identity, callback, session and logout tests passed')
