import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { connect } from '../lib/business.mjs'
import { library, prepare } from '../lib/content.mjs'
import { canPublish } from '../lib/operator.mjs'
const db = connect(':memory:')
const lib = library(db)
process.env.CONTENT_UIDS = 'editor'
process.env.ADMIN_UIDS = 'manager'
assert.equal(canPublish('editor', 'web'), true)
assert.equal(canPublish('editor', 'mini'), false)
assert.equal(canPublish('viewer', 'web'), false)
const form = new FormData()
for (const k of ['name', 'author', 'type']) form.append(k, 'Test')
form.append('kind', 'studio')
form.set('type', '水彩笔刷')
form.set('edition', '试用')
form.set('software', 'Photoshop')
form.append('package', new Blob(['not a zip']), 'file.zip')
await assert.rejects(prepare(form), { status: 400 })
const uid = 'editor'
const original = Buffer.from('internal test fixture')
const input = (kind) => ({
  info: { kind, name: 'Test', author: uid, type: 'A', desc: '' },
  images: [Buffer.from('photo')],
  pack: kind === 'studio' ? original : null,
})
const api = (method, path, body = {}, extra = {}) =>
  db.execute({ method, path, uid, channel: 'mini', body, key: randomUUID(), ...extra })
for (const kind of ['gallery', 'studio']) {
  const row = lib.change('save', null, uid, input(kind))
  const { id } = row
  assert.equal(lib.list(kind).length, 0)
  assert.throws(() => lib.asset(id, '0', false), { status: 404 })
  const pub = lib.change('publish', id, uid, row)
  assert.equal(lib.list(kind).length, 1)
  assert.throws(() => lib.change('hide', id, uid, row), { status: 409 })
  assert.equal(api('GET', (kind === 'gallery' ? 'works/' : 'products/') + id).id, id)
  if (kind === 'studio') {
    assert.throws(() => lib.asset(id, 'package', false), { status: 404 })
    assert.throws(() => api('POST', 'orders', { sku: id, price: 100 }), { status: 409 })
    api('PATCH', 'admin/stock/' + id, { price: 100, qty: 1, enabled: true, previous: 0 }, { admin: true })
    const order = api('POST', 'orders', { sku: id, price: 100 })
    db.payment(order.id, 'test', 'paid', 100)
  }
  const hidden = lib.change('hide', id, uid, pub)
  assert.throws(() => lib.asset(id, '0', false), { status: 404 })
  if (kind === 'studio') {
    const { key } = api('POST', 'downloads', { sku: id })
    assert.equal(Buffer.compare(api('GET', 'downloads/' + key).packageBytes, original), 0)
    assert.throws(() => lib.change('save', id, uid, { ...input(kind), version: hidden.version }), {
      status: 409,
    })
  }
}
db.auth.close()
console.log('Content permissions, publishing, version conflicts and private delivery passed')
