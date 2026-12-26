'use client'
import { useState, useEffect } from 'react'
import { choices, labels, limits, guess, stem, pair } from '../../lib/choices.mjs'
export function Selects({ kind, item = {}, update, prefix = '', shared = false }) {
  return Object.entries(choices[kind]).map(([key, values]) => {
    const label = kind === 'gallery' ? '作品分类' : labels[key]
    const value = values.includes(item[key]) ? item[key] : ''
    return (
      <label key={key}>
        {label}
        <select
          required={!shared}
          name={prefix + key}
          {...(update ? { value, onChange: (e) => update(key, e.target.value) } : { defaultValue: value })}
        >
          <option disabled={!shared} value="">
            {shared ? '批量设置' : '请选择'}
          </option>
          {values.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
    )
  })
}
function Thumbnail({ file }) {
  const [url, set] = useState('')
  useEffect(() => {
    if (!file) return
    const src = URL.createObjectURL(file)
    set(src)
    return () => URL.revokeObjectURL(src)
  }, [file])
  return file && url ? <img src={url} alt={file.name} /> : <small>缺少封面</small>
}
export function Batch({ kind, save, cancel, busy }) {
  const studio = kind === 'studio'
  const [rows, set] = useState([]),
    [defaults, apply] = useState({}),
    [author, write] = useState(''),
    [error, warn] = useState('')
  const size = rows.reduce((n, r) => n + r.file.size + (r.cover?.size || 0), 0)
  function update(i, k, v) {
    set((all) => all.map((r, j) => (i === j ? { ...r, [k]: v } : r)))
  }
  function pick(e) {
    const files = Array.from(e.target.files)
    e.target.value = ''
    if (!files.length) return
    if (files.length > limits[kind]) return warn('超过本批上限，请分批选择')
    if (files.some((f) => !f.size || f.size > (studio ? 64 : 15) * 1048576))
      return warn('文件为空或超出单个文件限制')
    if (rows.length && !confirm('重新选择会替换当前待导入清单，继续吗？')) return
    set(
      files.map((file) => ({
        file,
        name: stem(file).slice(0, 80),
        ...defaults,
        software: defaults.software || guess(file),
      })),
    )
    warn('')
  }
  function match(e) {
    const images = Array.from(e.target.files)
    e.target.value = ''
    try {
      const covers = pair(
        rows.map((r) => r.file),
        images,
      )
      set(rows.map((r, i) => ({ ...r, cover: covers[i] || r.cover })))
      warn('已匹配 ' + covers.filter(Boolean).length + ' 张封面。可以逐行补充或替换。')
    } catch (err) {
      warn(err.message)
    }
  }
  function submit(e) {
    e.preventDefault()
    if (!rows.length || busy) return
    if (size >= 100 * 1048576) return warn('请分批导入，总大小需小于 100 MB')
    if (studio && rows.some((r) => !r.cover || r.cover.size > 15 * 1048576))
      return warn('请为每套笔刷选择 15 MB 以内的封面')
    const form = new FormData()
    form.set('kind', kind)
    form.set('author', author)
    form.set('count', rows.length)
    rows.forEach((r, i) => {
      const add = (k, v) => form.set(i + '-' + k, v)
      add('images', studio ? r.cover : r.file)
      if (studio) add('package', r.file)
      add('name', r.name)
      for (const k of Object.keys(choices[kind])) add(k, r[k])
    })
    warn('')
    save(form)
  }
  return (
    <form className="batch" onSubmit={submit}>
      <fieldset disabled={busy}>
        <div className="op-line">
          <label className="outline">
            选择{studio ? '笔刷文件' : '作品图片'}
            <input
              type="file"
              hidden
              multiple
              onChange={pick}
              accept={
                studio
                  ? '.zip,.abr,.brush,.brushset,.sut,.gbr,.gih,.kpp,.tpl'
                  : 'image/png,image/jpeg,image/webp'
              }
            />
          </label>
          {studio && rows.length > 0 && (
            <label className="outline">
              匹配同名封面
              <input type="file" hidden multiple accept="image/png,image/jpeg,image/webp" onChange={match} />
            </label>
          )}
          <small>
            已选 {rows.length} / {limits[kind]} · {(size / 1048576).toFixed(1)} / 100 MB
          </small>
        </div>
        <p>
          {studio
            ? '每个笔刷文件或 ZIP 生成一份草稿，单个最多 64 MB。封面与笔刷同名即可自动匹配，也可逐行选择。请核对推荐软件。'
            : '每张图片生成一份草稿，单张最多 15 MB。支持 JPG、PNG、WebP。'}
          文件名自动用作标题，可逐项修改。
        </p>
        <div className="op-line">
          <label>
            作者 / 工作室
            <input value={author} required maxLength={80} onChange={(e) => write(e.target.value)} />
          </label>
          <Selects
            shared
            kind={kind}
            item={defaults}
            update={(k, v) => {
              apply({ ...defaults, [k]: v })
              if (v) set(rows.map((r) => ({ ...r, [k]: v })))
            }}
          />
        </div>
        {rows.map((r, i) => (
          <div key={i} className="op-line batch-row">
            <label>
              <Thumbnail file={studio ? r.cover : r.file} />
              {studio && (
                <>
                  换封面
                  <input
                    type="file"
                    hidden
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      if (e.target.files.length) update(i, 'cover', e.target.files[0])
                      e.target.value = ''
                    }}
                  />
                </>
              )}
            </label>
            <label title={r.file.name}>
              名称
              <input
                required
                maxLength={80}
                value={r.name}
                onChange={(e) => update(i, 'name', e.target.value)}
              />
            </label>
            <Selects kind={kind} item={r} prefix={i + '-'} update={(k, v) => update(i, k, v)} />
            <button type="button" onClick={() => set(rows.filter((x) => x !== r))}>
              移除
            </button>
          </div>
        ))}
        {error && <p role="status">{error}</p>}
        <div className="op-line">
          <button className="dark" disabled={!rows.length}>
            {busy ? '正在导入…' : '导入 ' + rows.length + ' 份草稿'}
          </button>
          <button type="button" className="outline" onClick={cancel}>
            取消
          </button>
        </div>
      </fieldset>
    </form>
  )
}
