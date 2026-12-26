'use client'
import { useState, useEffect } from 'react'
import { api } from '../../lib/client.mjs'
import { choices } from '../../lib/choices.mjs'
import { products, arts, membership } from '../../lib/catalog.mjs'
import './center.css'
const names = {
  overview: '我的画廊',
  orders: '订单与权益',
  photos: '私人照片',
  devices: '电子相框',
  service: '服务与留言',
  artist: '艺术家中心',
  settings: '账号设置',
  admin: '运营工作台',
  editors: '运营权限',
  stock: '库存管理',
}
const labels = {
  withdrawn: '已撤回',
  open: '待受理',
  approved: '已通过',
  rejected: '未通过',
  processing: '处理中',
  closed: '已回复',
  pending: '待处理',
  expired: '已过期',
  paid: '已支付',
  refunded: '已退款',
  reversed: '已冲回',
  settled: '已结算',
}
const title = (id) => [...products, membership].find((x) => x.id === id)?.name || id
const money = (n) => '¥' + (n / 100).toFixed(2)
const date = (n) => new Date(n).toLocaleString('zh-CN')
function Rows({ items, children }) {
  return items.length ? (
    items.map((x) => <article key={x.id}>{children(x)}</article>)
  ) : (
    <p className="blank">暂无记录</p>
  )
}
function Record({ item: x }) {
  return (
    <>
      <strong>{x.subject || title(x.sku)}</strong>
      <em>{labels[x.status]}</em>
      <small>
        {date(x.created)} · {x.id}
      </small>
      {x.notes && <p>{x.notes}</p>}
      {x.contact && <p>{x.contact}</p>}
      {x.amount != null && <p>{money(x.amount)}</p>}
      {x.reply && <blockquote>处理回复 · {x.reply}</blockquote>}
    </>
  )
}
export default function Center() {
  const [tab, setTab] = useState('overview'),
    [data, set] = useState(null),
    [msg, say] = useState(''),
    [busy, lock] = useState(false),
    [guest, setGuest] = useState(false)
  async function refresh() {
    const session = await api('auth/session')
    if (!session.uid) {
      setGuest(true)
      return
    }
    const [d, g] = await Promise.all([api('me/center'), api('me/gallery')])
    if (d.admin) {
      d.queue = await api('admin/queue')
      d.stock = await api('admin/stock')
      d.editors = await api('admin/editors')
    }
    set({ ...d, ...g, ...session })
  }
  useEffect(() => {
    const t = new URLSearchParams(location.search).get('tab')
    if (Object.hasOwn(names, t)) setTab(t)
    refresh().catch((e) => say(e.message))
  }, [])
  async function run(fn) {
    if (busy) return
    lock(true)
    say('')
    try {
      const result = await fn()
      await refresh()
      say(result || '已保存')
    } catch (e) {
      say(e.message)
    } finally {
      lock(false)
    }
  }
  function form(fn) {
    return (e) => {
      e.preventDefault()
      const f = e.currentTarget
      run(async () => {
        const result = await fn(Object.fromEntries(new FormData(f)))
        if (tab !== 'stock') f.reset()
        return result
      })
    }
  }
  function submit(path) {
    return form(async (fields) => {
      const r = await api(path, 'POST', fields)
      return '已受理 · ' + r.id
    })
  }
  const remove = (path) => {
    if (confirm('确认移除此项？'))
      run(async () => {
        await api(path, 'DELETE')
        return '已移除'
      })
  }
  const artist = tab === 'artist'
  if (!data)
    return (
      <main className="hub">
        <div className="hub-welcome">
          <span className="eyebrow">PIXRORO · MY SPACE</span>
          <h1>我的万象洛洛</h1>
          <p>{msg || (guest ? '登录后可管理画廊、设备和服务记录。' : '正在读取账号…')}</p>
          {guest && (
            <a href="/center?login=1" className="dark">
              登录 / 注册
            </a>
          )}{' '}
          <a href="/my" className="outline">
            我的画廊
          </a>
        </div>
      </main>
    )
  return (
    <main className="hub">
      <aside>
        <span className="eyebrow">PIXRORO · MY SPACE</span>
        <h1>我的万象洛洛</h1>
        <div>
          {Object.entries(names)
            .filter(([k]) => !['admin', 'stock', 'editors'].includes(k) || data.admin)
            .map(([k, v]) => (
              <button
                key={k}
                aria-pressed={tab === k}
                onClick={() => {
                  setTab(k)
                  say('')
                  history.replaceState(history.state, '', '/center?tab=' + k)
                }}
              >
                {v}
              </button>
            ))}
        </div>
        {data.publisher && (
          <a className="center-entry" href="/operations">
            内容管理 →
          </a>
        )}
      </aside>
      <section>
        <h2>{names[tab]}</h2>
        {msg && <p role="status">{msg}</p>}
        <fieldset disabled={busy}>
          {tab === 'overview' && (
            <>
              <div className="hub-banner">
                <div>
                  <span className="eyebrow">PRIVATE GALLERY</span>
                  <h3>
                    {data.favorites.length} 件收藏 · {data.configs.length} 套搭配
                  </h3>
                  <a className="primary" href="/my">
                    进入私人画廊
                  </a>
                </div>
                <img src="/assets/team-uniform.png" alt="" />
              </div>
              <h3>专属展览方案</h3>
              <Rows items={data.intents}>
                {(x) => (
                  <>
                    <b>
                      {x.finish} · {x.size} 吋 · {x.theme}
                    </b>
                    <small>
                      {date(x.created)} · {x.art}
                    </small>
                    <p>参考价 ¥{x.price} 起 · 尚未下单</p>
                    <button onClick={() => remove('intents/' + x.id)}>删除方案</button>
                  </>
                )}
              </Rows>
              <h3>导入本机数据</h3>
              <p>将此浏览器的游客收藏与搭配添加到当前账号。原有数据保留，照片不会自动上传。</p>
              <button
                className="outline"
                onClick={() =>
                  run(async () => {
                    let count = 0
                    for (const prefix of ['', 'account:' + data.uid + ':']) {
                      const favorites = JSON.parse(localStorage.getItem(prefix + 'pix-favs') || '[]'),
                        configs = JSON.parse(localStorage.getItem(prefix + 'pix-config') || '[]')
                      if (favorites.length + configs.length) {
                        await api('me/imports', 'POST', { favorites, configs })
                        count += favorites.length + configs.length
                      }
                    }
                    return count ? '已导入，重复内容已跳过' : '未找到可导入的本机记录'
                  })
                }
              >
                确认导入
              </button>
            </>
          )}
          {tab === 'orders' && (
            <>
              <h3>我的权益</h3>
              <Rows items={data.entitlements}>
                {(x) => (
                  <>
                    <strong>{title(x.sku)}</strong>
                    <small>{x.until ? '有效期至 ' + date(x.until) : '长期有效'}</small>
                    {x.sku !== 'annual' && (
                      <button
                        onClick={() =>
                          run(async () => {
                            const t = await api('downloads', 'POST', { sku: x.sku })
                            const r = await fetch('/api/downloads/' + t.key)
                            if (!r.ok) throw Error('资源未上架或授权已失效')
                            const a = document.createElement('a')
                            a.href = URL.createObjectURL(await r.blob())
                            a.download = x.sku + '.zip'
                            a.click()
                            setTimeout(() => URL.revokeObjectURL(a.href), 5000)
                            return '下载已开始'
                          })
                        }
                      >
                        下载资源
                      </button>
                    )}
                  </>
                )}
              </Rows>
              <h3>小程序订单</h3>
              <Rows items={data.orders}>
                {(x) => (
                  <>
                    <Record item={x} />
                    <p>{money(x.price)}</p>
                  </>
                )}
              </Rows>
            </>
          )}
          {tab === 'photos' && (
            <>
              <p>
                这里的照片会保存到账号。最多 30 张，每张不超过 15 MB。系统将转换为 WebP，长边最大 2560 像素。
              </p>
              <form
                onSubmit={form(async ({ photo }) => {
                  await api('uploads', 'POST', photo)
                  return '已上传'
                })}
              >
                <input
                  aria-label="选择照片"
                  name="photo"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  required
                />
                <button className="primary">上传到账号</button>
              </form>
              <div className="hub-images">
                {data.uploads.map((x) => (
                  <article key={x.id}>
                    <a href={'/api/uploads/' + x.id} target="_blank" rel="noreferrer">
                      <img src={'/api/uploads/' + x.id} alt="私人照片" />
                    </a>
                    <button onClick={() => remove('uploads/' + x.id)}>删除照片</button>
                  </article>
                ))}
              </div>
            </>
          )}
          {tab === 'devices' && (
            <>
              <form onSubmit={submit('devices/bind')}>
                <label>
                  设备配对码
                  <input required name="code" autoComplete="off" placeholder="输入设备提供的一次性配对码" />
                </label>
                <button className="primary">绑定相框</button>
              </form>
              <Rows items={data.devices}>
                {(x) => (
                  <>
                    <strong>{x.id}</strong>
                    <em>{x.version === x.ack ? '版本一致' : '等待设备同步'}</em>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        const works = new FormData(e.currentTarget).getAll('art')
                        run(async () => {
                          await api('devices/' + x.id + '/playlist', 'PUT', { works })
                        })
                      }}
                    >
                      {arts.map((a) => (
                        <label key={a.id}>
                          <input
                            type="checkbox"
                            name="art"
                            value={a.id}
                            defaultChecked={JSON.parse(x.playlist).includes(a.id)}
                          />
                          {a.name}
                        </label>
                      ))}
                      <button className="primary">更新播放列表</button>
                    </form>
                    <button onClick={() => remove('devices/' + x.id)}>解除绑定</button>
                  </>
                )}
              </Rows>
            </>
          )}
          {(artist || tab === 'service') && (
            <>
              {artist && data.artist ? (
                <>
                  <h3>提交作品</h3>
                  {data.uploads.length ? (
                    <form
                      onSubmit={form(async (fields) => {
                        await api('artist/works', 'POST', { ...fields, consent: true })
                        return '作品已提交审核'
                      })}
                    >
                      <label>
                        作品名称
                        <input name="subject" required maxLength={120} />
                      </label>
                      <label>
                        类别
                        <select name="type" required defaultValue="">
                          <option value="" disabled>
                            请选择作品分类
                          </option>
                          {choices.gallery.type.map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        创作说明
                        <textarea name="notes" required maxLength={2000} />
                      </label>
                      <div className="hub-images">
                        {data.uploads.map((x) => (
                          <label key={x.id}>
                            <img src={'/api/uploads/' + x.id} alt="待选图片" />
                            <input type="radio" required name="photo" value={x.id} /> 选择此图
                          </label>
                        ))}
                      </div>
                      <label>
                        <input type="checkbox" required />{' '}
                        我拥有展示权，允许平台留存独立副本，审核后在艺术画廊公开展示。撤回作品可停止展示。
                      </label>
                      <button className="primary">提交作品审核</button>
                    </form>
                  ) : (
                    <button className="outline" onClick={() => setTab('photos')}>
                      先上传作品图片
                    </button>
                  )}
                  <Rows items={data.submissions}>
                    {(x) => (
                      <>
                        <Record item={x} />
                        <small>平台留档 · SHA-256 {x.hash}（非第三方存证）</small>
                        {x.status !== 'withdrawn' && (
                          <button onClick={() => remove('artist/works/' + x.id)}>撤回作品</button>
                        )}
                      </>
                    )}
                  </Rows>
                  <h3>我的分润记录</h3>
                  <Rows items={data.settlements}>{(x) => <Record item={x} />}</Rows>
                </>
              ) : (
                <form onSubmit={submit(artist ? 'artist-applications' : 'support')}>
                  <label>
                    {artist ? '艺术家名称' : '留言主题'}
                    <input name="subject" required maxLength={120} />
                  </label>
                  <label>
                    {artist ? '个人简介及公开作品集链接' : '问题描述'}
                    <textarea name="notes" rows={4} required maxLength={2000} />
                  </label>
                  <label>
                    联系方式（选填）
                    <input name="contact" maxLength={120} />
                  </label>
                  <button className="primary">{artist ? '提交驻馆申请' : '提交留言'}</button>
                </form>
              )}
              <h3>{artist ? '申请记录' : '服务记录'}</h3>
              <Rows items={data.requests.filter((x) => (x.kind === 'artist-applications') === artist)}>
                {(x) => <Record item={x} />}
              </Rows>
            </>
          )}
          {tab === 'editors' && data.admin && (
            <>
              <p>
                请通过公司内部渠道核实员工身份和网站账号编号。此授权仅允许管理内容，不含订单、财务和库存。服务器预设权限由部署人员管理。
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const f = e.currentTarget
                  const body = Object.fromEntries(new FormData(f))
                  const id = body.account.trim()
                  if (!confirm('确认授权 ' + body.label + ' 管理并发布内容？\n' + id)) return
                  run(async () => {
                    await api('admin/editors/' + encodeURIComponent(id), 'PUT', { label: body.label })
                    f.reset()
                    return '已开通内容权限'
                  })
                }}
              >
                <label>
                  员工备注
                  <input name="label" required maxLength={50} placeholder="运营同事的姓名或工号" />
                </label>
                <label>
                  完整网站账号编号
                  <input name="account" required placeholder="从账号设置复制，不填微信号或手机号" />
                </label>
                <button className="primary">授予内容权限</button>
              </form>
              <h3>后台授权的运营人员</h3>
              <Rows items={data.editors}>
                {(x) => (
                  <>
                    <strong>{x.label}</strong>
                    <small>
                      {x.uid} · {date(x.created)}
                    </small>
                    <button
                      onClick={() => {
                        if (confirm('撤销 ' + x.label + ' 的内容权限？'))
                          run(async () => {
                            await api('admin/editors/' + x.uid, 'DELETE')
                            return '已撤销后台授权'
                          })
                      }}
                    >
                      撤销权限
                    </button>
                  </>
                )}
              </Rows>
            </>
          )}
          {tab === 'settings' && (
            <>
              <h3>账号和隐私</h3>
              <p>账号编号 · {data.uid}</p>
              <button
                className="outline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(data.uid)
                    say('账号编号已复制')
                  } catch {
                    say('请手动复制上方完整账号编号')
                  }
                }}
              >
                复制账号编号
              </button>
              <p>
                微信身份标识用于识别账号。收藏、搭配、照片和咨询记录保存在服务端，供账号本人使用。授权运营人员可处理申请、咨询与结算。退出登录不会清除游客数据。
              </p>
              {data.mode === 'wechat' && (
                <button
                  className="outline"
                  onClick={() =>
                    run(async () => {
                      const t = await api('account/link-tickets', 'POST', {})
                      return '小程序绑定码（5 分钟有效，仅供本人使用） ' + t.key
                    })
                  }
                >
                  获取小程序绑定码
                </button>
              )}
              <h3>注销账号</h3>
              <p>
                注销后将删除账号资料、照片、收藏与方案，并解除设备绑定。涉及交易或合作协议时请先联系客服。
              </p>
              <button
                className="outline"
                onClick={() => {
                  if (prompt('输入“注销账号”确认永久删除') === '注销账号')
                    run(async () => {
                      await api('me', 'DELETE', { confirm: '注销账号' })
                      location.replace('/')
                    })
                }}
              >
                注销账号
              </button>
            </>
          )}
          {tab === 'stock' &&
            data.admin &&
            data.stock.map((x) => (
              <form
                key={x.id}
                onSubmit={form(async (f) => {
                  await api('admin/stock/' + x.id, 'PATCH', {
                    price: Number(f.price),
                    qty: Number(f.qty),
                    enabled: !!f.enabled,
                    previous: x.qty,
                  })
                  return '库存已更新'
                })}
              >
                <b>{x.name}</b>
                <label>
                  单价（分）
                  <input name="price" type="number" min="1" required defaultValue={x.price} />
                </label>
                <label>
                  可售数量
                  <input name="qty" type="number" min="0" required defaultValue={x.qty} />
                </label>
                <label>
                  <input type="checkbox" name="enabled" defaultChecked={!!x.enabled} /> 开放销售
                </label>
                <button className="primary">更新商品</button>
              </form>
            ))}
          {tab === 'admin' && data.admin && (
            <Rows items={data.queue}>
              {(x) => (
                <>
                  <Record item={x} />
                  <small>
                    {x.kind} · {x.owner}
                  </small>
                  {x.kind === 'submissions' && x.status !== 'withdrawn' && (
                    <img src={'/api/submission-images/' + x.id} alt={x.subject} />
                  )}
                  {['open', 'processing', 'pending'].includes(x.status) && (
                    <form
                      onSubmit={form(async (fields) => {
                        await api('admin/queue/' + x.id, 'PATCH', { kind: x.kind, ...fields })
                      })}
                    >
                      <select name="status" aria-label="处理状态">
                        {(['artist-applications', 'submissions'].includes(x.kind)
                          ? ['approved', 'rejected']
                          : x.kind === 'settlements'
                            ? ['settled']
                            : ['processing', 'closed']
                        ).map((k) => (
                          <option key={k} value={k}>
                            {labels[k]}
                          </option>
                        ))}
                      </select>
                      <textarea
                        name="reply"
                        aria-label="处理回复"
                        required
                        placeholder="填写处理回复或结算凭证编号"
                      />
                      <button className="primary">确认处理</button>
                    </form>
                  )}
                </>
              )}
            </Rows>
          )}
        </fieldset>
      </section>
    </main>
  )
}
