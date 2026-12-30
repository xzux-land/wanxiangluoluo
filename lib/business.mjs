import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { products, arts, finishes, scenes, options, packPrices, exhibition, membership } from './catalog.mjs'
import { openAuth } from './auth.mjs'
const catalog = [...products, membership]
const day = 86400000
const ticket = () => randomBytes(16).toString('hex')
export const digest = (v) => createHash('sha256').update(v).digest('hex')
export function check(ok, status = 400, message = '请检查提交内容') {
  if (!ok) throw Object.assign(new Error(message), { status })
}
function field(v, max = 120, required = true) {
  check(typeof v === 'string' && v.trim().length <= max && (!required || v.trim()))
  return v.trim()
}
function config(raw) {
  check(raw && typeof raw === 'object')
  return Object.fromEntries(
    Object.entries(options).map(([k, values]) => {
      check(values.includes(raw[k]), 400, '搭配参数有误，请重新选择')
      return [k, raw[k]]
    }),
  )
}
export function connect(file = process.env.AUTH_DB || '.data/auth.sqlite') {
  const auth = openAuth(file)
  const { db } = auth
  db.exec(`
 PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,owner TEXT NOT NULL,kind TEXT NOT NULL,data TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS by_user ON records(owner,kind,created);
 CREATE TABLE IF NOT EXISTS media(id TEXT PRIMARY KEY,owner TEXT,bytes BLOB,created INTEGER);
 CREATE TABLE IF NOT EXISTS publications(id TEXT PRIMARY KEY,data TEXT,count INTEGER,version INTEGER,status TEXT,updated INTEGER);
 CREATE TABLE IF NOT EXISTS publication_files(id TEXT,slot TEXT,bytes BLOB,PRIMARY KEY(id,slot));
 CREATE TABLE IF NOT EXISTS publication_log(id TEXT,operator TEXT,action TEXT,created INTEGER);
 CREATE TABLE IF NOT EXISTS submissions(id TEXT PRIMARY KEY,bytes BLOB);
 CREATE TABLE IF NOT EXISTS dedup(owner TEXT,key TEXT,signature TEXT,result TEXT,expires INTEGER,PRIMARY KEY(owner,key));
 CREATE TABLE IF NOT EXISTS stock(id TEXT PRIMARY KEY,price INTEGER,qty INTEGER,enabled INTEGER DEFAULT 0,artist TEXT,rate INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS devices(id TEXT PRIMARY KEY,secret TEXT UNIQUE,pair TEXT UNIQUE,until INTEGER,owner TEXT,playlist TEXT DEFAULT '[]',version INTEGER DEFAULT 0,ack INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS grants(key TEXT PRIMARY KEY,kind TEXT,owner TEXT,value TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS limits(bucket TEXT PRIMARY KEY,hits INTEGER,expires INTEGER);
 CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,orderId TEXT,action TEXT,created INTEGER);
 `)
  const sql = (q) => db.prepare(q)
  for (const p of catalog)
    sql('INSERT OR IGNORE INTO stock(id,price,qty) VALUES(?,?,0)').run(
      p.id,
      { annual: 89900, s4: 1990, f1: 49900 }[p.id] ?? null,
    )
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const out = fn()
      db.exec('COMMIT')
      return out
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function limit(key, max) {
    const n = Date.now()
    sql('DELETE FROM limits WHERE expires<=?').run(n)
    const { hits } = sql(
      'INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',
    ).get(digest(key), n + 60000)
    check(hits <= max, 429, '操作频繁，请稍后重试')
  }
  function put(owner, kind, data, id = randomUUID()) {
    const row = { ...data, id, created: Date.now() }
    sql('INSERT INTO records VALUES(?,?,?,?,?)').run(id, owner, kind, JSON.stringify(row), row.created)
    return row
  }
  function update(row, changes) {
    const result = { ...JSON.parse(row.data), ...changes }
    sql('UPDATE records SET data=? WHERE id=?').run(JSON.stringify(result), row.id)
    return result
  }
  function find(kind, id, owner) {
    const r = sql('SELECT * FROM records WHERE kind=? AND id=?').get(kind, id)
    check(r && (!owner || r.owner === owner), 404, '记录不存在')
    return r
  }
  const list = (owner, kind) =>
    sql('SELECT data FROM records WHERE owner=? AND kind=? ORDER BY created DESC,rowid DESC')
      .all(owner, kind)
      .map((r) => JSON.parse(r.data))
  function grant(owner, kind, value, seconds = 300) {
    const key = ticket(),
      expires = Date.now() + seconds * 1000
    sql('INSERT INTO grants VALUES(?,?,?,?,?)').run(digest(key), kind, owner, JSON.stringify(value), expires)
    return { key, expires }
  }
  function redeem(owner, kind, key) {
    const g = sql('DELETE FROM grants WHERE key=? AND kind=? AND expires>? RETURNING *').get(
      digest(field(key)),
      kind,
      Date.now(),
    )
    check(g && (!owner || g.owner === owner), 410, '凭据已失效')
    return { ...g, value: JSON.parse(g.value) }
  }
  const publishedBrush = (id) =>
    sql(
      "SELECT id FROM publications WHERE id=? AND status='live' AND json_extract(data,'$.kind')='studio'",
    ).get(id)
  const stock = (id) => sql('SELECT * FROM stock WHERE id=?').get(id)
  function expire() {
    const now = Date.now()
    for (const table of ['grants', 'dedup', 'attempts', 'sessions'])
      sql('DELETE FROM ' + table + ' WHERE expires<=?').run(now)
    for (const r of sql(
      "SELECT * FROM records WHERE kind='orders' AND created<=? AND json_extract(data,'$.status')='pending'",
    ).all(now - 900000)) {
      const order = update(r, { status: 'expired' })
      sql('UPDATE stock SET qty=qty+1 WHERE id=?').run(order.sku)
    }
  }
  function payment(id, event, action, amount) {
    return transaction(() => {
      const r = find('orders', id),
        o = JSON.parse(r.data)
      check(typeof event === 'string' && event === event.trim())
      check(amount === o.price && ['paid', 'refunded'].includes(action))
      const seen = sql('SELECT * FROM events WHERE id=?').get(field(event))
      if (seen) {
        check(seen.orderId === id && seen.action === action, 409)
        return o
      }
      check(
        action === 'paid' ? o.status === 'pending' && o.created > Date.now() - 900000 : o.status === 'paid',
        409,
      )
      sql('INSERT INTO events VALUES(?,?,?,?)').run(event, id, action, Date.now())
      if (action === 'paid') {
        const kind = catalog.find((x) => x.id === o.sku)?.kind || 'brush'
        if (['membership', 'brush', 'sketch'].includes(kind)) {
          const from = Math.max(
            Date.now(),
            ...list(r.owner, 'rights')
              .filter((x) => x.sku === o.sku)
              .map((x) => x.until || 0),
          )
          put(
            r.owner,
            'rights',
            { sku: o.sku, order: id, until: kind === 'membership' ? from + 365 * day : null },
            'right-' + id,
          )
        }
        if (o.artist)
          put(
            o.artist,
            'settlements',
            { order: id, sku: o.sku, amount: Math.floor((amount * o.rate) / 10000), status: 'pending' },
            'share-' + id,
          )
      } else {
        sql('DELETE FROM records WHERE id=?').run('right-' + id)
        sql('UPDATE stock SET qty=qty+1 WHERE id=?').run(o.sku)
        if (o.artist) update(find('settlements', 'share-' + id), { status: 'reversed' })
      }
      return update(r, { status: action, updated: Date.now() })
    })
  }
  function execute({ uid, channel, method, path, body = {}, query = {}, key, admin = false, device, media }) {
    const read = method === 'GET',
      post = method === 'POST',
      del = method === 'DELETE'
    const parts = path.split('/'),
      id = parts.at(-1),
      base = parts.slice(0, -1).join('/')
    const b = body
    const own = (kind) => list(uid, kind)
    const remove = (kind) => {
      find(kind, id, uid)
      sql('DELETE FROM records WHERE id=?').run(id)
      return { ok: true }
    }
    const rights = () => own('rights').filter((x) => !x.until || x.until > Date.now())
    const artlist = () =>
      catalog
        .concat(
          sql("SELECT * FROM publications WHERE status='live' AND json_extract(data,'$.kind')='studio'")
            .all()
            .map((row) => ({
              ...JSON.parse(row.data),
              id: row.id,
              kind: 'brush',
              cat: '素材',
              src: '/api/content/image/' + row.id + '/0',
            })),
        )
        .map((x) => {
          const { price, qty, enabled } = stock(x.id)
          return { ...x, price, available: !!enabled && qty > 0, stock: enabled ? qty : 0 }
        })
    function dispatch() {
      const approved = () =>
        sql(
          "SELECT data FROM records WHERE kind='submissions' AND json_extract(data,'$.status')='approved' ORDER BY created DESC",
        )
          .all()
          .map(({ data }) => {
            const { id, subject: name, author, notes: desc, type, created } = JSON.parse(data)
            return {
              id,
              name,
              type,
              author,
              desc,
              created,
              kind: 'art',
              cat: '艺术',
              src: '/api/submission-images/' + id,
            }
          })
      if (read && base === 'submission-images') {
        const row = find('submissions', id)
        check(admin || row.owner === uid || JSON.parse(row.data).status === 'approved', 404)
        const file = sql('SELECT bytes FROM submissions WHERE id=?').get(id)
        check(file, 404)
        return { binary: file.bytes }
      }
      if (read && path === 'frame-options') return { options, scenes, finishes, packPrices, basePrice: 49900 }
      if (read && path === 'exhibitions')
        return [exhibition, { id: 'resident', title: '驻馆新作', works: approved().map((x) => x.id) }]
      if (read && (['works', 'products'].includes(path) || ['works', 'products'].includes(base))) {
        let rows = artlist()
        if (parts[0] === 'works') {
          const gallery = sql(
            "SELECT id,data FROM publications WHERE status='live' AND json_extract(data,'$.kind')='gallery' ORDER BY updated DESC",
          )
            .all()
            .map(({ id, data }) => ({
              ...JSON.parse(data),
              id,
              kind: 'art',
              cat: '艺术',
              src: '/api/content/image/' + id + '/0',
            }))
          rows = gallery.concat(
            rows.filter((x) => x.kind === 'art'),
            approved(),
          )
        }
        if (query.exhibition === 'resident')
          rows = rows.filter((x) => x.src?.startsWith('/api/submission-images/') && x.kind === 'art')
        if (query.exhibition === 'nature') rows = rows.filter((x) => exhibition.works.includes(x.id))
        if (base) {
          const item = rows.find((x) => x.id === id)
          check(item, 404)
          return item
        }
        const offset = Number(query.cursor || 0),
          size = Number(query.limit || 100)
        check(
          Number.isSafeInteger(offset) && offset >= 0 && Number.isInteger(size) && size >= 1 && size <= 100,
        )
        rows = rows.filter(
          (x) =>
            (!query.cat || x.cat === query.cat) &&
            (!query.type || x.type === query.type) &&
            [x.name, x.cat, x.desc]
              .join(' ')
              .toLowerCase()
              .includes((query.q || '').toLowerCase()),
        )
        return {
          items: rows.slice(offset, offset + size),
          total: rows.length,
          next: offset + size < rows.length ? offset + size : null,
        }
      }
      if (path === 'devices/sync') {
        const row = sql('SELECT * FROM devices WHERE secret=?').get(digest(device || ''))
        check(row, 401)
        if (post) {
          check(b.version === row.version, 409)
          sql('UPDATE devices SET ack=version WHERE id=?').run(row.id)
        } else check(read, 405)
        return { version: row.version, playlist: JSON.parse(row.playlist), bound: !!row.owner }
      }
      check(uid, 401, '请先登录')
      const fav = (sku) => {
        check(products.some((p) => p.id === sku))
        const k = uid + ':' + sku
        if (!sql('SELECT id FROM records WHERE id=?').get(k)) put(uid, 'favorites', { sku }, k)
        return { ok: true }
      }
      function save(raw) {
        const c = config(raw)
        check(c.source !== 'personal')
        const prior = own('configs').find((x) => Object.keys(c).every((k) => x[k] === c[k]))
        return prior || put(uid, 'configs', c)
      }
      if (read && path === 'me/gallery')
        return {
          favorites: own('favorites').map((x) => x.sku),
          configs: own('configs'),
          intent: own('intents')[0] || null,
        }
      if (read && path === 'me/favorites') return own('favorites').map((x) => x.sku)
      if (base === 'me/favorites') {
        if (method === 'PUT') return fav(id)
        if (del) {
          sql("DELETE FROM records WHERE owner=? AND kind='favorites' AND id=?").run(uid, uid + ':' + id)
          return { ok: true }
        }
      }
      if (post && path === 'me/imports') {
        check(
          Array.isArray(b.favorites) &&
            Array.isArray(b.configs) &&
            b.configs.length + b.favorites.length <= 500,
        )
        b.favorites.forEach(fav)
        b.configs.forEach(save)
        return { ok: true }
      }
      if (post && path === 'me/configs') return save(b)
      if (read && ['me/configs', 'me/intents', 'me/orders'].includes(path)) return own(id)
      if (del && base === 'me/configs') return remove('configs')
      if (del && base === 'intents') return remove('intents')
      if (post && path === 'intents') {
        const c = config(b)
        return put(uid, 'intents', {
          ...c,
          config: c,
          finish: finishes.find((x) => x[0] === c.finish)[1],
          size: { 10: '10.1', 15: '15.6' }[c.size] || c.size,
          art: c.source === 'personal' ? '个人照片（不保存图片）' : arts.find((x) => x.id === c.art).name,
          price: 499 + packPrices[c.pack],
        })
      }
      if (post && path === 'artist/works') {
        const artist = own('artist-applications').find((x) => x.status === 'approved')
        check(artist, 403)
        check(b.consent === true && own('submissions').length < 100)
        const image = sql('SELECT bytes FROM media WHERE owner=? AND id=?').get(uid, field(b.photo))
        check(image, 404)
        const record = put(uid, 'submissions', {
          author: artist.subject,
          subject: field(b.subject),
          type: field(b.type),
          notes: field(b.notes, 2000),
          status: 'open',
          hash: digest(image.bytes),
          consent: true,
        })
        sql('INSERT INTO submissions VALUES(?,?)').run(record.id, image.bytes)
        return record
      }
      if (del && base === 'artist/works') {
        const r = find('submissions', id, uid)
        sql('DELETE FROM submissions WHERE id=?').run(id)
        return update(r, { status: 'withdrawn', updated: Date.now() })
      }
      if (post && ['briefs', 'support', 'artist-applications'].includes(path)) {
        if (path === 'artist-applications')
          check(!own(path).some((x) => ['open', 'approved'].includes(x.status)), 409, '已有申请记录')
        return put(uid, path, {
          subject: field(b.subject),
          notes: field(b.notes, 2000),
          contact: field(b.contact ?? '', 120, false),
          status: 'open',
        })
      }
      if (read && path === 'me/entitlements') return rights()
      if (read && path === 'artist/settlements') {
        check(
          own('artist-applications').some((x) => x.status === 'approved'),
          403,
        )
        return own('settlements')
      }
      if (post && path === 'uploads') {
        check(
          media && sql('SELECT count(*) n FROM media WHERE owner=?').get(uid).n < 30,
          400,
          '每个账号最多保存 30 张图片',
        )
        const photo = randomUUID()
        sql('INSERT INTO media VALUES(?,?,?,?)').run(photo, uid, media, Date.now())
        return { id: photo }
      }
      if (base === 'uploads' && (del || read)) {
        const row = sql('SELECT bytes FROM media WHERE owner=? AND id=?').get(uid, id)
        check(row, 404)
        if (read) return { binary: row.bytes }
        sql('DELETE FROM media WHERE id=?').run(id)
        return { ok: true }
      }
      if (post && path === 'downloads') {
        check(rights().some((x) => x.sku === b.sku) && /^(s[1-4]|pub-[a-f0-9-]+)$/.test(b.sku), 403)
        return grant(uid, 'download', b.sku, 60)
      }
      if (read && base === 'downloads') {
        const { value } = redeem(uid, 'download', id)
        check(
          rights().some((x) => x.sku === value),
          403,
        )
        if (value.startsWith('pub-')) {
          const file = sql("SELECT bytes FROM publication_files WHERE id=? AND slot='package'").get(value)
          check(file, 404)
          return { download: value, packageBytes: file.bytes }
        }
        return { download: value }
      }

      if (post && path === 'mini/handoffs') {
        check(catalog.some((p) => p.id === b.sku) || publishedBrush(b.sku))
        return grant(uid, 'handoff', { sku: b.sku, config: b.config ? config(b.config) : null })
      }
      if (post && path === 'mini/resolve') {
        check(channel === 'mini', 403)
        return redeem(uid, 'handoff', b.key).value
      }
      if (post && path === 'orders') {
        check(channel === 'mini', 403)
        const item = stock(field(b.sku))
        if (item?.id.startsWith('pub-')) check(publishedBrush(item.id), 409)
        check(item?.enabled && item.qty > 0 && item.price > 0, 409, '商品未开放或库存不足')
        check(b.price === item.price, 409, '价格已变更')
        if (item.id === 'annual')
          check(
            !rights().some((x) => x.sku === 'annual') &&
              !own('orders').some((x) => x.sku === 'annual' && x.status === 'pending'),
            409,
            '已有会员或待支付订单',
          )
        sql('UPDATE stock SET qty=qty-1 WHERE id=?').run(item.id)
        return put(uid, 'orders', {
          sku: item.id,
          price: item.price,
          artist: item.artist,
          rate: item.rate,
          status: 'pending',
        })
      }
      if (post && path === 'devices/bind') {
        const d = sql(
          'UPDATE devices SET owner=?,pair=NULL,until=NULL WHERE pair=? AND until>? AND owner IS NULL RETURNING id',
        ).get(uid, digest(field(b.code)), Date.now())
        check(d, 410, '配对码无效或已过期')
        return d
      }
      if (method === 'PUT' && parts.length === 3 && parts[0] === 'devices' && id === 'playlist') {
        check(
          Array.isArray(b.works) &&
            b.works.length <= 100 &&
            b.works.every((v) => arts.some((x) => x.id === v)),
        )
        const row = sql(
          'UPDATE devices SET playlist=?,version=version+1 WHERE id=? AND owner=? RETURNING version',
        ).get(JSON.stringify(b.works), parts[1], uid)
        check(row, 404)
        return row
      }
      if (del && base === 'devices') {
        check(
          sql("UPDATE devices SET owner=NULL,playlist='[]',version=version+1 WHERE id=? AND owner=?").run(
            id,
            uid,
          ).changes,
          404,
        )
        return { ok: true }
      }
      if (post && path === 'account/link-tickets') {
        check(channel === 'web', 403)
        return grant(uid, 'link', {})
      }
      if (post && path === 'account/link-confirmations') {
        check(channel === 'mini', 403)
        const web = redeem(null, 'link', b.key).owner
        if (web === uid) return { linked: true }
        const union = sql('SELECT * FROM unions WHERE uid IN (?,?)').all(uid, web)
        check(union.length <= 1, 409, '微信身份冲突，需人工核验')
        check(
          !sql('SELECT 1 FROM identities a JOIN identities b ON a.app=b.app WHERE a.uid=? AND b.uid=?').get(
            web,
            uid,
          ),
          409,
        )
        check(
          !sql(
            'SELECT 1 FROM records WHERE owner=? UNION ALL SELECT 1 FROM devices WHERE owner=? UNION ALL SELECT 1 FROM media WHERE owner=?',
          ).get(uid, uid, uid),
          409,
          '小程序已有数据，需人工核验',
        )
        for (const table of ['identities', 'unions'])
          sql('UPDATE ' + table + ' SET uid=? WHERE uid=?').run(web, uid)
        sql('DELETE FROM sessions WHERE uid=?').run(uid)
        for (const table of ['grants', 'dedup']) sql('DELETE FROM ' + table + ' WHERE owner=?').run(uid)
        sql('DELETE FROM users WHERE id=?').run(uid)
        put(web, 'links', { previous: uid })
        return { linked: true, loginRequired: true }
      }
      if (path === 'admin/editors' || base === 'admin/editors') {
        check(admin && channel === 'web', 403)
        if (read && path === 'admin/editors')
          return sql("SELECT data FROM records WHERE kind='editor' ORDER BY created DESC")
            .all()
            .map((r) => JSON.parse(r.data))
        check(base === 'admin/editors' && /^[a-f0-9-]{36}$/.test(id))
        const key = 'editor-' + id
        if (del) {
          find('editor', key, id)
          sql('DELETE FROM records WHERE id=?').run(key)
          sql('INSERT INTO publication_log VALUES(?,?,?,?)').run(id, uid, 'revoke', Date.now())
          return { ok: true }
        }
        check(method === 'PUT', 405)
        check(
          sql('SELECT 1 FROM identities WHERE uid=? AND app=?').get(id, process.env.WECHAT_WEB_ID || ''),
          404,
          '未找到该网站账号，请先扫码登录并核对编号',
        )
        check(
          ![process.env.ADMIN_UIDS, process.env.CONTENT_UIDS].some((v) =>
            v?.split(',').some((x) => x.trim() === id),
          ),
          409,
          '此账号已由服务器配置授权',
        )
        check(!list(id, 'editor').length, 409, '该账号已有权限')
        sql('INSERT INTO publication_log VALUES(?,?,?,?)').run(id, uid, 'grant', Date.now())
        return put(id, 'editor', { uid: id, label: field(b.label, 50), operator: uid }, key)
      }
      const queues = ['support', 'briefs', 'artist-applications']
      if (admin && read && path === 'admin/stock') return artlist().map((x) => ({ ...x, ...stock(x.id) }))
      if (admin && method === 'PATCH' && base === 'admin/stock') {
        if (id.startsWith('pub-')) check(publishedBrush(id), 409)
        check(
          Number.isSafeInteger(b.price) &&
            b.price > 0 &&
            b.price <= 100000000 &&
            Number.isSafeInteger(b.qty) &&
            b.qty >= 0 &&
            typeof b.enabled === 'boolean',
        )
        check(
          sql('UPDATE stock SET price=?,qty=?,enabled=? WHERE id=? AND qty=?').run(
            b.price,
            b.qty,
            Number(b.enabled),
            id,
            b.previous,
          ).changes,
          409,
          '库存变化，请刷新后重试',
        )
        return { ok: true }
      }
      if (read && path === 'me/center') {
        const artist = own('artist-applications').some((x) => x.status === 'approved')
        return {
          admin,
          artist,
          submissions: own('submissions'),
          requests: queues
            .flatMap((k) => own(k).map((x) => ({ ...x, kind: k })))
            .sort((a, b) => b.created - a.created),
          devices: sql('SELECT id,playlist,version,ack FROM devices WHERE owner=?').all(uid),
          uploads: sql('SELECT id,created FROM media WHERE owner=? ORDER BY created DESC').all(uid),
          orders: own('orders'),
          entitlements: rights(),
          settlements: artist ? own('settlements') : [],
          intents: own('intents'),
        }
      }
      if (read && path === 'admin/queue') {
        check(admin, 403)
        return sql(
          "SELECT * FROM records WHERE kind IN ('support','briefs','artist-applications','settlements','submissions') ORDER BY created DESC",
        )
          .all()
          .map((r) => ({ ...JSON.parse(r.data), kind: r.kind, owner: r.owner }))
      }
      if (method === 'PATCH' && base === 'admin/queue') {
        check(admin, 403)
        check([...queues, 'settlements', 'submissions'].includes(b.kind))
        const r = find(b.kind, id)
        const allowed = ['artist-applications', 'submissions'].includes(b.kind)
          ? ['approved', 'rejected']
          : b.kind === 'settlements'
            ? ['settled']
            : ['processing', 'closed']
        check(
          allowed.includes(b.status) && ['open', 'processing', 'pending'].includes(JSON.parse(r.data).status),
          409,
        )
        return update(r, {
          status: b.status,
          reply: field(b.reply, 1000),
          updated: Date.now(),
          operator: uid,
        })
      }
      if (del && path === 'me') {
        check(b.confirm === '注销账号' && !admin, 403)
        check(
          !own('orders').some((o) => ['pending', 'paid'].includes(o.status)) &&
            !own('settlements').length &&
            !own('artist-applications').some((x) => x.status === 'approved'),
          409,
          '存在交易或艺术家协议，请先联系服务团队处理',
        )
        for (const t of ['records', 'media', 'grants', 'dedup'])
          sql('DELETE FROM ' + t + ' WHERE owner=?').run(uid)
        sql("UPDATE devices SET owner=NULL,playlist='[]',version=version+1 WHERE owner=?").run(uid)
        for (const t of ['sessions', 'unions', 'identities'])
          sql('DELETE FROM ' + t + ' WHERE uid=?').run(uid)
        sql('DELETE FROM users WHERE id=?').run(uid)
        return { ok: true }
      }
      check(false, 404, '接口不存在')
    }
    if (read && ['me/center', 'me/orders', 'admin/stock', 'products'].includes(path)) transaction(expire)
    if (read && base !== 'downloads') return dispatch()
    return transaction(() => {
      expire()
      const cache =
        uid &&
        post &&
        ![
          'account/link-confirmations',
          'mini/resolve',
          'downloads',
          'account/link-tickets',
          'mini/handoffs',
        ].includes(path)
      if (!cache) return dispatch()
      check(typeof key === 'string' && /^[a-zA-Z0-9_-]{8,128}$/.test(key), 400, '缺少请求编号')
      const sig = digest(path + JSON.stringify(b) + (media ? digest(media) : ''))
      const old = sql('SELECT * FROM dedup WHERE owner=? AND key=?').get(uid, key)
      if (old) {
        check(old.signature === sig, 409)
        return JSON.parse(old.result)
      }
      const result = dispatch()
      sql('INSERT INTO dedup VALUES(?,?,?,?,?)').run(uid, key, sig, JSON.stringify(result), Date.now() + day)
      return result
    })
  }
  return { auth, sql, transaction, execute, limit, payment, expire }
}
