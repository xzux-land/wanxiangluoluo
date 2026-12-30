import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { connect, digest } from '../lib/business.mjs'
import { options } from '../lib/catalog.mjs'
const { auth, execute, sql, payment, limit } = connect(':memory:')
const { uid } = auth.login('web', 'web', 'studio', { openid: 'a' })
const other = auth.login('mini', 'mini', 'studio', { openid: 'b' }).uid
const run = (method, path, body = {}, extra = {}) =>
  execute({ uid, channel: 'web', path, body, method, key: randomUUID(), ...extra })
const get = (path, extra) => run('GET', path, {}, extra)
const post = (path, data, extra) => run('POST', path, data, extra)
const fails = (fn, status) => assert.throws(fn, (e) => e.status === status)
const admin = { uid: 'operator', admin: true }
const mini = { channel: 'mini' }
assert.equal(get('works').total, 4)
assert.equal(get('products', { query: { q: '水彩' } }).total, 1)
assert.equal(get('products', { query: { limit: '2' } }).next, 2)
fails(() => get('me/gallery', { uid: null }), 401)
fails(() => get('admin/queue'), 403)
const cfg = Object.fromEntries(Object.entries(options).map(([k, v]) => [k, v[0]]))
const imp = { configs: [cfg], favorites: ['a1'] }
const key = randomUUID()
post('me/imports', imp, { key })
post('me/imports', imp, { key })
fails(() => post('me/imports', { ...imp, favorites: ['a2'] }, { key }), 409)
assert.deepEqual(get('me/favorites'), ['a1'])
assert.equal(get('me/configs').length, 1)
const cid = get('me/configs')[0].id
fails(() => run('DELETE', 'me/configs/' + cid, {}, { uid: other }), 404)
fails(() => post('me/configs', { ...cfg, finish: 'invalid' }), 400)
assert.equal(post('intents', { ...cfg, price: 1 }).price, 568)
const msg = { subject: 'test', notes: 'hello', contact: '' }
for (const kind of ['support', 'briefs', 'artist-applications']) {
  const r = post(kind, msg)
  const body = { kind, status: kind === 'artist-applications' ? 'approved' : 'closed', reply: 'ok' }
  fails(() => run('PATCH', 'admin/queue/' + r.id, body), 403)
  run('PATCH', 'admin/queue/' + r.id, body, admin)
}
assert.equal(get('me/center').artist, true)
const photo = post('uploads', {}, { media: Buffer.from('test') })
fails(() => get('uploads/' + photo.id, { uid: other }), 404)
const work = post('artist/works', { ...msg, type: '画', consent: true, photo: photo.id })
fails(() => get('submission-images/' + work.id, { uid: other }), 404)
run('PATCH', 'admin/queue/' + work.id, { kind: 'submissions', reply: 'ok', status: 'approved' }, admin)
assert.equal(get('works').total, 5)
run('DELETE', 'uploads/' + photo.id)
assert.ok(get('submission-images/' + work.id, { uid: null }).binary)
run('DELETE', 'artist/works/' + work.id)
assert.equal(get('works').total, 4)
const handoff = post('mini/handoffs', { sku: 'f1' })
fails(() => post('mini/resolve', handoff, { uid: other, ...mini }), 410)
assert.equal(post('mini/resolve', handoff, mini).sku, 'f1')
fails(() => post('mini/resolve', handoff, mini), 410)
sql("UPDATE stock SET qty=1,enabled=1,artist=?,rate=6000 WHERE id='s4'").run(uid)
const order = { sku: 's4', price: 1990 }
fails(() => post('orders', order), 403)
fails(() => post('orders', { ...order, price: 1 }, mini), 409)
const o = post('orders', order, mini)
fails(() => post('orders', order, mini), 409)
fails(() => payment(o.id, 'id1', 'paid', 1), 400)
payment(o.id, 'id1', 'paid', 1990)
payment(o.id, 'id1', 'paid', 1990)
assert.equal(get('artist/settlements')[0].amount, 1194)
const dl = post('downloads', { sku: 's4' })
assert.equal(get('downloads/' + dl.key).download, 's4')
fails(() => get('downloads/' + dl.key), 410)
payment(o.id, 'id2', 'refunded', 1990)
fails(() => post('downloads', { sku: 's4' }), 403)
assert.equal(get('artist/settlements')[0].status, 'reversed')
sql('INSERT INTO devices(id,secret,pair,until) VALUES(?,?,?,?)').run(
  'frame',
  digest('secret'),
  digest('pin'),
  Date.now() + 10000,
)
post('devices/bind', { code: 'pin' })
fails(() => post('devices/bind', { code: 'pin' }), 410)
run('PUT', 'devices/frame/playlist', { works: ['a2'] })
assert.deepEqual(get('devices/sync', { device: 'secret' }).playlist, ['a2'])
fails(() => post('devices/sync', { version: 0 }, { device: 'secret', uid: null }), 409)
post('devices/sync', { version: 1 }, { device: 'secret', uid: null })
run('DELETE', 'devices/frame')
const link = post('account/link-tickets')
post('account/link-confirmations', link, { uid: other, ...mini })
assert.equal(auth.login('mini', 'mini', 'studio', { openid: 'b' }).uid, uid)
const third = auth.login('web', 'web', 'studio', { openid: 'c' })
run('DELETE', 'me', { confirm: '注销账号' }, { uid: third.uid })
assert.equal(auth.read(third.key, 'web'), undefined)
limit('test', 1)
fails(() => limit('test', 1), 429)
assert.deepEqual(get('frame-options').options.room,['living','studio','bedroom','dining'])
for(const [pack,total] of Object.entries({25:568,50:587,100:657,200:787})){
  const plan=post('intents',{...cfg,room:'dining',pack})
  assert.equal(plan.room,'dining')
  assert.equal(plan.price,total)
}
auth.close()
console.log('Business flows, access controls, isolation, retries and refunds passed')
