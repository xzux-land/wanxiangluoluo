'use client'
import { useState, useEffect } from 'react'
import { api } from '../lib/client.mjs'
export default function Resident() {
  const [items, set] = useState([]),
    [next, more] = useState(null),
    [error, say] = useState('')
  async function load(cursor = 0) {
    try {
      const data = await api('works?exhibition=resident&limit=12&cursor=' + cursor)
      set((old) => (cursor ? [...old, ...data.items] : data.items))
      more(data.next)
      say('')
    } catch {
      say('驻馆作品暂时无法加载')
    }
  }
  useEffect(() => {
    load()
  }, [])
  if (!items.length && !error) return null
  return (
    <section className="section">
      <div className="section-heading">
        <h2>驻馆新作</h2>
      </div>
      <div className="product-grid">
        {items.map((item) => (
          <article className="product" key={item.id}>
            <a href={item.src} target="_blank" rel="noreferrer">
              <img src={item.src} alt={item.name} />
            </a>
            <div className="product-content">
              <small>
                {item.author} · {item.type}
              </small>
              <h3>{item.name}</h3>
              <p>{item.desc}</p>
            </div>
          </article>
        ))}
      </div>
      {error && <p>{error}</p>}
      {(next || error) && (
        <button className="outline" onClick={() => load(next || 0)}>
          {error ? '重试' : '查看更多'}
        </button>
      )}
    </section>
  )
}
