'use client'
import { useEffect, useState } from 'react'
import { api } from '../../lib/client.mjs'
import { Viewer } from '../../components/Publications'
import './ops.css'
import { Batch, Selects } from './Batch'
const names = { gallery: '艺术画廊', studio: '洛洛有艺' }
const states = { draft: '草稿', live: '已发布', hidden: '已下架' }
function Editor({ item, cancel, save, busy }) {
  const [images, set] = useState([])
  useEffect(() => () => images.forEach((url) => URL.revokeObjectURL(url)), [images])
  const studio = item.kind === 'studio'
  return (
    <form
      className="op-edit"
      onSubmit={(e) => {
        e.preventDefault()
        save(new FormData(e.currentTarget))
      }}
    >
      <input type="hidden" name="kind" value={item.kind} />
      <input type="hidden" name="version" value={item.version || 0} />
      <div>
        <label>
          展示图片 · 首张作为封面
          <input
            type="file"
            accept="image/png,image/webp,image/jpeg"
            name="images"
            multiple
            required={!item.id}
            onChange={(e) => {
              const files = Array.from(e.target.files)
              e.target.setCustomValidity(files.length > 6 ? '最多选择 6 张图片' : '')
              set(files.slice(0, 6).map((f) => URL.createObjectURL(f)))
            }}
          />
        </label>
        <small>JPG、PNG、WebP，每张最多 15 MB，共 1–6 张。{item.id && '重新选择会替换整组图片。'}</small>
        <div className="op-pics">
          {(images.length ? images : item.images || []).map((src, i) => (
            <img src={src} key={src} alt={'预览 ' + (i + 1)} />
          ))}
        </div>
        {studio && (
          <>
            <label>
              笔刷交付包
              <input
                type="file"
                accept=".zip,.abr,.brush,.brushset,.sut,.gbr,.gih,.kpp,.tpl"
                name="package"
                required={!item.id}
              />
            </label>
            <small>
              可直接上传 ABR、BRUSH、BRUSHSET、SUT、GBR、GIH、KPP 或 TPL。多个笔刷和配套图文请打成 ZIP，最多
              64 MB。
              {item.id && '留空保留原包。'}
            </small>
          </>
        )}
      </div>
      <div>
        <label>
          {studio ? '笔刷' : '作品'}名称
          <input name="name" required maxLength={80} defaultValue={item.name} />
        </label>
        <label>
          作者 / 工作室
          <input name="author" required maxLength={80} defaultValue={item.author} />
        </label>
        <Selects kind={item.kind} item={item} />
        <label>
          内容介绍
          <textarea rows={4} name="desc" maxLength={1200} defaultValue={item.desc} />
        </label>
        <div className="op-line">
          <button className="dark" disabled={busy}>
            {busy ? '保存中…' : '保存草稿'}
          </button>
          <button type="button" className="outline" onClick={cancel} disabled={busy}>
            取消
          </button>
        </div>
        <small>单次提交合计不超过 100 MB。保存后仅运营人员可见。</small>
      </div>
    </form>
  )
}
export default function Operations() {
  const [list, set] = useState(null),
    [session, login] = useState(null),
    [editing, edit] = useState(null),
    [preview, view] = useState(null),
    [msg, say] = useState(''),
    [busy, lock] = useState(false),
    [search, find] = useState(''),
    [status, filter] = useState(''),
    [kind, choose] = useState('')
  useEffect(() => {
    api('auth/session')
      .then((x) => {
        login(x)
        if (x.uid) return api('content/manage').then(set)
      })
      .catch((e) => say(e.message))
  }, [])
  async function work(fn) {
    if (busy) return
    lock(true)
    say('')
    try {
      const text = await fn()
      set(await api('content/manage'))
      say(text)
    } catch (e) {
      say(e.message)
    } finally {
      lock(false)
    }
  }
  const reset = () => {
    find('')
    filter('')
    choose('')
    edit(null)
    say('')
  }
  function save(form) {
    work(async () => {
      const r = await fetch(
        (editing.batch ? '/api/content/batch' : '/api/content/save') + (editing.id ? '/' + editing.id : ''),
        {
          method: 'POST',
          body: form,
        },
      )
      const x = await r.json().catch(() => ({ error: '上传失败，请检查文件大小' }))
      if (!r.ok) {
        window.scrollTo(0, 0)
        throw Error(x.error)
      }
      reset()
      window.scrollTo(0, 0)
      if (editing.batch) return '已导入 ' + x.count + ' 份草稿，预览确认后再发布。'
      return '「' + x.name + '」已存为草稿。请预览检查后再发布。'
    })
  }
  function change(x, action) {
    const prompt = {
      hide: '下架后访客将无法查看，销售也将关闭。',
      publish: '确认已检查图片、授权及配套文件？发布后访客可见。',
      discard: '永久删除这份草稿和附件？',
    }
    if (!confirm('「' + x.name + '」\n' + prompt[action])) return
    work(async () => {
      await api('content/' + action + '/' + x.id, 'POST', { version: x.version })
      reset()
      return (
        '「' +
        x.name +
        '」' +
        { hide: '已下架', publish: '已发布至' + names[x.kind], discard: '已删除' }[action]
      )
    })
  }
  const matches = (list || []).filter(
    (x) =>
      (!status || status === x.status) &&
      (!kind || kind === x.kind) &&
      [x.name, x.type, x.author, x.software, x.edition]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  )
  return (
    <main className="ops">
      <div className="op-title">
        <div>
          <span className="eyebrow">PIXRORO · CONTENT STUDIO</span>
          <h1>
            {editing
              ? names[editing.kind] +
                ' · ' +
                (editing.batch ? '批量导入' : editing.id ? '编辑草稿' : '新建草稿')
              : '内容管理'}
          </h1>
        </div>
        {session?.mode === 'demo' && <span className="op-tag">本地测试 · 不影响正式站点</span>}
      </div>
      {msg && <p role="status">{msg}</p>}
      {!list ? (
        <div className="op-gate">
          <h2>{session && !session.uid ? '运营人员登录' : msg ? '暂时无法访问' : '正在验证权限…'}</h2>
          {session && !session.uid ? (
            <>
              <p>请使用公司授权的微信账号登录。</p>
              <button className="dark" onClick={() => document.querySelector('.account-entry').click()}>
                登录运营后台
              </button>
            </>
          ) : (
            <a href="/center">返回账号中心</a>
          )}
        </div>
      ) : editing?.batch ? (
        <Batch kind={editing.kind} cancel={reset} busy={busy} save={save} />
      ) : editing ? (
        <Editor item={editing} save={save} cancel={reset} busy={busy} />
      ) : (
        <>
          <div className="op-shelves">
            {Object.entries(names).map(([k, name]) => (
              <button
                key={k}
                onClick={() => {
                  say('')
                  edit({ kind: k })
                }}
              >
                <span>
                  {name}
                  <b>＋ 新建{k === 'gallery' ? '画廊作品' : '笔刷套装'}</b>
                  <small>{k === 'gallery' ? '作品封面与系列配图' : '效果图、配套图案与笔刷包'}</small>
                </span>
              </button>
            ))}
          </div>
          <div className="op-batch-links">
            {Object.keys(names).map((k) => (
              <button
                key={k}
                className="outline"
                onClick={() => {
                  say('')
                  edit({ kind: k, batch: true })
                }}
              >
                批量导入{k === 'gallery' ? '作品' : '笔刷'}
              </button>
            ))}
          </div>
          <div className="op-line op-toolbar">
            <h2>
              内容库 <small>{matches.length}</small>
            </h2>
            <input
              type="search"
              placeholder="搜索名称、作者"
              aria-label="搜索"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
            <select value={kind} aria-label="栏目" onChange={(e) => choose(e.target.value)}>
              <option value="">全部栏目</option>
              {Object.entries(names).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <select value={status} aria-label="状态" onChange={(e) => filter(e.target.value)}>
              <option value="">全部状态</option>
              {Object.entries(states).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          {!matches.length && (
            <div className="op-gate">
              <h2>{list.length ? '没有匹配的内容' : '还没有上传内容'}</h2>
              <p>
                {list.length
                  ? '试试其他筛选条件。'
                  : '选择上方栏目开始上传。草稿仅内部可见，确认发布后才会展示在网页上。'}
              </p>
            </div>
          )}
          {matches.map((x) => (
            <article key={x.id}>
              <img src={x.images[0]} alt="" />
              <div>
                <b>{x.name}</b>
                <small>
                  {names[x.kind]} · {x.type} · {x.author} · {x.images.length} 张
                </small>
              </div>
              <span className={'op-tag ' + x.status}>{states[x.status]}</span>
              <small>{new Date(x.updated).toLocaleString('zh-CN')}</small>
              <div className="op-line">
                <button onClick={() => view(x)}>预览</button>
                {x.status === 'live' ? (
                  <>
                    <a target="_blank" rel="noreferrer" href={'/' + x.kind}>
                      查看网页
                    </a>
                    <button disabled={busy} onClick={() => change(x, 'hide')}>
                      下架
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        say('')
                        edit(x)
                      }}
                    >
                      编辑
                    </button>
                    {x.status === 'draft' && (
                      <button disabled={busy} onClick={() => change(x, 'discard')}>
                        删除
                      </button>
                    )}
                    <button className="dark" disabled={busy} onClick={() => change(x, 'publish')}>
                      发布
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
          {preview && <Viewer item={preview} internal close={() => view(null)} />}
        </>
      )}
    </main>
  )
}
