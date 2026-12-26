import { choices, limits } from './choices.mjs'
import { randomUUID } from 'node:crypto'
import { ZipFile } from 'yazl'
import sharp from 'sharp'
import { fromBufferPromise } from 'yauzl'
import { crc32 } from 'node:zlib'
import { check } from './business.mjs'

export const MB = 1024 * 1024
async function image(file) {
  check(file?.size && file.size <= 15 * MB, 400, '单张图片不能超过 15 MB')
  try {
    const img = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 36000000 })
    const meta = await img.metadata()
    check(['png', 'jpeg', 'webp'].includes(meta.format))
    return await img
      .rotate()
      .resize(2560, 2560, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 90 })
      .toBuffer()
  } catch {
    check(false, 400, '请选择有效的 JPG、PNG 或 WebP 图片，最多 3600 万像素')
  }
}
const extension = /\.(abr|brush|brushset|sut|gbr|gih|kpp|tpl)$/i
async function brush(file) {
  if (extension.test(file.name)) {
    check(file.size > 0 && file.size <= 64 * MB, 400, '单个笔刷文件请控制在 64 MB 内')
    const archive = new ZipFile()
    archive.addBuffer(Buffer.from(await file.arrayBuffer()), 'PIXRORO.' + file.name.split('.').pop(), {
      compress: false,
    })
    archive.end()
    const chunks = []
    for await (const chunk of archive.outputStream) chunks.push(chunk)
    return Buffer.concat(chunks)
  }
  check(file.size <= 64 * MB && /\.zip$/i.test(file.name), 400, '笔刷请打包为 64 MB 以内的 ZIP 文件')
  const bytes = Buffer.from(await file.arrayBuffer())
  let zip
  try {
    zip = await fromBufferPromise(bytes, { lazyEntries: true })
    let total = 0,
      count = 0
    check(zip.entryCount <= 300)
    for await (const entry of zip.eachEntry()) {
      const name = entry.fileName
      if (name.endsWith('/')) continue
      check(!entry.isEncrypted() && ((entry.externalFileAttributes >>> 16) & 0xf000) !== 0xa000)
      total += entry.uncompressedSize
      check(total <= 256 * MB)
      if (name.startsWith('__MACOSX/') || name.endsWith('.DS_Store')) continue
      const isBrush = extension.test(name)
      check(isBrush || /\.(png|jpe?g|webp|txt|pdf)$/i.test(name))
      if (isBrush && entry.uncompressedSize > 0) count++
      let crc = 0
      for await (const chunk of await zip.openReadStreamPromise(entry)) crc = crc32(chunk, crc)
      check(crc === entry.crc32)
    }
    check(count > 0)
    return bytes
  } catch {
    check(
      false,
      400,
      '请检查 ZIP，需包含有效的笔刷文件，可附图片、TXT 或 PDF，不支持加密包或超过 256 MB 的解压内容',
    )
  } finally {
    zip?.close()
  }
}
export async function prepare(form) {
  const text = (key, max, required = true) => {
    const value = form.get(key) || ''
    check(typeof value === 'string' && value.length <= max && (!required || value.trim()))
    return value.trim()
  }
  const kind = text('kind', 12)
  check(['gallery', 'studio'].includes(kind))
  const info = {
    kind,
    name: text('name', 80),
    author: text('author', 80),
    type: text('type', 50),
    desc: text('desc', 1200, false),
  }
  for (const [key, values] of Object.entries(choices[kind])) {
    const value = text(key, 50)
    check(values.includes(value), 400, '请从列表中选择分类、套餐或软件')
    info[key] = value
  }
  const files = form.getAll('images').filter((x) => x.size)
  check(files.length <= 6, 400, '最多可上传 6 张图片')
  const images = []
  for (const f of files) images.push(await image(f))
  const attachment = form.get('package')
  const pack = kind === 'studio' && attachment?.size ? await brush(attachment) : null
  return { info, images, pack, version: Number(form.get('version')) }
}
export async function prepareBatch(form) {
  const count = Number(form.get('count')),
    kind = form.get('kind')
  check(
    ['gallery', 'studio'].includes(kind) && Number.isInteger(count) && count > 0 && count <= limits[kind],
    400,
    '导入数量超出限制',
  )
  const items = []
  for (let i = 0; i < count; i++) {
    const part = new FormData()
    part.set('kind', kind)
    part.set('author', form.get('author') || '')
    for (const key of ['name', 'images', 'package', ...Object.keys(choices[kind])]) {
      const value = form.get(i + '-' + key)
      if (value) part.set(key, value)
    }
    try {
      const item = await prepare(part)
      check(item.images.length === 1 && (kind === 'gallery' || item.pack), 400, '缺少封面或笔刷')
      items.push(item)
    } catch (e) {
      check(false, 400, '第 ' + (i + 1) + ' 项：' + e.message + '。整批未导入。')
    }
  }
  return items
}
export function library({ sql, transaction }) {
  const get = (id) => sql('SELECT * FROM publications WHERE id=?').get(id)
  function view(row, internal) {
    const { id, version, count, status, updated } = row
    return {
      ...JSON.parse(row.data),
      id,
      version,
      images: Array.from({ length: count }, (_, i) => '/api/content/image/' + id + '/' + i + '?v=' + version),
      ...(internal ? { status, updated } : {}),
    }
  }
  function list(kind, internal = false) {
    const rows = internal
      ? sql('SELECT * FROM publications ORDER BY updated DESC').all()
      : sql("SELECT * FROM publications WHERE status='live' ORDER BY updated DESC").all()
    return rows.map((row) => view(row, internal)).filter((item) => !kind || item.kind === kind)
  }
  function asset(id, slot, internal) {
    const row = get(id)
    check(row && (row.status === 'live' || internal) && (slot !== 'package' || internal), 404)
    const file = sql('SELECT bytes FROM publication_files WHERE id=? AND slot=?').get(id, slot)
    check(file, 404)
    return file.bytes
  }
  function write(action, id, uid, input) {
    const old = id ? get(id) : null
    if (id) check(old && old.version === input.version, 409, '内容已更新，请刷新后重试')
    else check(action === 'save')
    const now = Date.now()
    id = id || 'pub-' + randomUUID()
    if (action === 'save') {
      const { info, images, pack } = input
      check(!old || old.status !== 'live', 409, '已发布的内容请先下架')
      check(!old || JSON.parse(old.data).kind === info.kind)
      check(images.length || old, 400, '请选择封面图片')
      check(info.kind !== 'studio' || pack || old, 400, '请上传笔刷 ZIP')
      if (pack && old)
        check(
          !sql("SELECT id FROM records WHERE kind='orders' AND json_extract(data,'$.sku')=?").get(id),
          409,
          '已有订单，请新建笔刷商品以保留历史交付文件',
        )
      sql(
        "INSERT INTO publications VALUES(?,?,?,1,'draft',?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,count=excluded.count,status='draft',version=version+1,updated=excluded.updated",
      ).run(id, JSON.stringify(info), images.length || old.count, now)
      const write = (slot, data) =>
        sql('INSERT OR REPLACE INTO publication_files VALUES(?,?,?)').run(id, slot, data)
      if (images.length) {
        sql("DELETE FROM publication_files WHERE id=? AND slot!='package'").run(id)
        images.forEach((bytes, i) => write(String(i), bytes))
      }
      if (pack) {
        write('package', pack)
        sql('INSERT OR IGNORE INTO stock(id,qty) VALUES(?,0)').run(id)
      }
    } else if (action === 'discard') {
      check(
        old.status === 'draft' &&
          !sql("SELECT 1 FROM records WHERE kind='orders' AND json_extract(data,'$.sku')=?").get(id),
        409,
        '仅允许删除无订单的草稿',
      )
      for (const table of ['publications', 'publication_files', 'stock'])
        sql('DELETE FROM ' + table + ' WHERE id=?').run(id)
    } else {
      const publish = action === 'publish'
      check(publish ? old.status !== 'live' : action === 'hide' && old.status === 'live', 409)
      sql('UPDATE publications SET status=?,version=version+1,updated=? WHERE id=?').run(
        publish ? 'live' : 'hidden',
        now,
        id,
      )
      if (!publish) sql('UPDATE stock SET enabled=0 WHERE id=?').run(id)
    }
    sql('INSERT INTO publication_log VALUES(?,?,?,?)').run(id, uid, action, now)
    return action === 'discard' ? { ok: true } : view(get(id), true)
  }
  function change(...args) {
    return transaction(() => write(...args))
  }
  function batch(uid, items) {
    return transaction(() => {
      for (const item of items) write('save', null, uid, item)
      return { count: items.length }
    })
  }
  return { list, asset, change, batch }
}
