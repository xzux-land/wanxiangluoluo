'use client'
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/client.mjs'
import './publications.css'

export function Viewer({ item, close, internal = false }) {
  const ref = useRef()
  const [index, select] = useState(0)
  useEffect(() => {
    ref.current.showModal()
  }, [])
  return (
    <dialog ref={ref} className="publication-view" onClose={close} aria-label={item.name}>
      <button className="close" aria-label="关闭预览" onClick={() => ref.current.close()}>
        ×
      </button>
      <span className="eyebrow">
        {internal ? '内部预览 · ' : ''}
        {item.kind === 'gallery' ? '艺术画廊' : '洛洛有艺'}
      </span>
      <h2>{item.name}</h2>
      <p>{[item.author, item.type, item.software, item.edition].filter(Boolean).join(' · ')}</p>
      <img className="publication-main" src={item.images[index]} alt={item.name} />
      {item.images.length > 1 && (
        <div className="publication-strip">
          {item.images.map((src, i) => (
            <button key={src} aria-pressed={i === index} onClick={() => select(i)}>
              <img src={src} alt={'第 ' + (i + 1) + ' 张'} />
            </button>
          ))}
        </div>
      )}
      <p style={{ whiteSpace: 'pre-wrap' }}>{item.desc}</p>
      {item.kind === 'studio' &&
        (internal ? (
          <a className="outline" href={'/api/content/package/' + item.id}>
            下载笔刷包测试
          </a>
        ) : (
          <p className="muted">笔刷授权与购买以微信小程序为准。</p>
        ))}
    </dialog>
  )
}
export default function Publications({ kind }) {
  const [items, set] = useState([]),
    [item, view] = useState(null),
    [error, fail] = useState(false)
  useEffect(() => {
    let active = true
    const load = () =>
      api('content/feed/' + kind)
        .then((rows) => {
          if (active) {
            set(rows)
            fail(false)
            view((old) => rows.find((x) => x.id === old?.id) || null)
          }
        })
        .catch(() => active && fail(true))
    load()
    window.addEventListener('focus', load)
    return () => {
      active = false
      window.removeEventListener('focus', load)
    }
  }, [kind])
  if (!items.length && !error) return null
  return (
    <section className="section">
      <span className="eyebrow">PIXRORO · SELECTION</span>
      <div className="section-heading">
        <h2>{kind === 'gallery' ? '精选作品' : '精选笔刷'}</h2>
      </div>
      {error && <p>内容暂时无法加载，请刷新重试。</p>}
      <div className="product-grid">
        {items.map((x) => (
          <button className="publication-card" onClick={() => view(x)} key={x.id}>
            <img loading="lazy" src={x.images[0]} alt="" />
            <h3>{x.name}</h3>
            <small>{[x.author, x.type, x.software, x.edition].filter(Boolean).join(' · ')}</small>
          </button>
        ))}
      </div>
      {item && <Viewer key={item.version} item={item} close={() => view(null)} />}
    </section>
  )
}
