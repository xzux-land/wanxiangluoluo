import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { connect } from '../lib/business.mjs'
import { library, prepareBatch } from '../lib/content.mjs'
import { canPublish } from '../lib/operator.mjs'
const db = connect(':memory:')
const lib = library(db)
process.env.WECHAT_WEB_ID = 'site'
const account = (name) => db.auth.login('web', 'site', 'test', { openid: name }).uid
const admin = account('admin'),
  staff = account('staff')
const allowed = () => canPublish(staff, 'web', db.sql)
const update = (uid, method) =>
  db.execute({
    uid,
    admin: uid === admin,
    channel: 'web',
    path: 'admin/editors/' + staff,
    method,
    body: { label: '编辑' },
  })
assert.equal(allowed(), false)
assert.throws(() => update(staff, 'PUT'), { status: 403 })
update(admin, 'PUT')
assert.equal(allowed(), true)
assert.equal(canPublish(staff, 'mini', db.sql), false)
assert.throws(() => db.execute({ uid: staff, channel: 'web', path: 'admin/queue', method: 'GET' }), {
  status: 403,
})
update(admin, 'DELETE')
assert.equal(allowed(), false)
const form = new FormData()
form.set('author', 'A')
form.set('kind', 'gallery')
form.set('count', '21')
await assert.rejects(prepareBatch(form), { status: 400 })
form.set('count', '2')
const photo = new Blob([readFileSync('public/assets/logo.webp')])
for (const i of [0, 1]) {
  form.set(i + '-images', photo, 'photo.webp')
  form.set(i + '-name', 'Item ' + i)
  form.set(i + '-type', '植物插画')
}
const rows = await prepareBatch(form)
assert.throws(() => lib.batch(staff, [rows[0], { ...rows[1], images: [] }]), { status: 400 })
assert.equal(lib.list(null, true).length, 0)
form.set('1-images', new Blob(['bad']), 'bad.jpg')
await assert.rejects(prepareBatch(form), /第 2 项/)
assert.equal(lib.batch(staff, rows).count, 2)
assert.equal(lib.list(null, true).length, 2)
assert.equal(lib.list('gallery').length, 0)
db.auth.close()
console.log('Editor permissions, batch rollback, limits and draft visibility passed')
