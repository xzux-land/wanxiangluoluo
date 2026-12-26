import { connect, digest, check } from '../lib/business.mjs'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
const [cmd, id, a, b, c, d] = process.argv.slice(2)
const { auth, sql, transaction, expire, payment } = connect()
try {
  if (cmd === 'backup') {
    check(id && !existsSync(id))
    sql('VACUUM INTO ?').run(id)
    console.log('备份完成', id)
  } else if (cmd === 'cleanup') {
    transaction(expire)
    console.log('清理完成')
  } else if (cmd === 'stock') {
    console.table(sql('SELECT * FROM stock').all())
  } else if (cmd === 'publish') {
    const price = Number(a),
      qty = Number(b),
      rate = Number(d || 0)
    check(
      Number.isSafeInteger(price) &&
        price > 0 &&
        price <= 100000000 &&
        Number.isSafeInteger(qty) &&
        qty >= 0 &&
        Number.isInteger(rate) &&
        rate >= 0 &&
        rate <= 10000,
    )
    if (c)
      check(
        sql(
          "SELECT id FROM records WHERE owner=? AND kind='artist-applications' AND json_extract(data,'$.status')='approved'",
        ).get(c),
        400,
        '艺术家尚未通过审核',
      )
    if (/^s[1-4]$/.test(id))
      check(
        existsSync(join(process.env.PRIVATE_FILES || '.data/files', id + '.zip')),
        400,
        '请先放置已授权交付文件',
      )
    check(
      sql('UPDATE stock SET price=?,qty=?,artist=?,rate=?,enabled=1 WHERE id=?').run(
        price,
        qty,
        c || null,
        rate,
        id,
      ).changes,
    )
    console.log('已上架', id)
  } else if (cmd === 'pause') {
    check(sql('UPDATE stock SET enabled=0 WHERE id=?').run(id).changes)
    console.log('已暂停', id)
  } else if (cmd === 'device') {
    check(/^[a-zA-Z0-9_-]{2,60}$/.test(id || ''))
    const key = randomBytes(32).toString('hex'),
      pin = randomBytes(8).toString('hex')
    check(
      sql(
        'INSERT INTO devices(id,secret,pair,until) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET secret=excluded.secret,pair=excluded.pair,until=excluded.until WHERE owner IS NULL',
      ).run(id, digest(key), digest(pin), Date.now() + 600000).changes,
      409,
      '该设备已绑定',
    )
    console.log('设备密钥（仅写入设备）', key, '配对码（10 分钟有效）', pin)
  } else if (cmd === 'reconcile') {
    check(process.env.CONFIRM_RECONCILIATION === 'yes', 403, '须先核验外部交易记录')
    console.log(payment(id, a, b, Number(c)).status)
  } else throw Error('可用操作 backup / cleanup / stock / publish / pause / device / reconcile')
} finally {
  auth.close()
}
