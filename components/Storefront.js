'use client'
import Publications from './Publications'
import Resident from './Resident'
import Account from './Account'
import { createContext, useState, useContext, useEffect, useReducer } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import parse from 'html-react-parser'
import { createStore } from '../lib/store.mjs'
const Context = createContext(null)
const menu = [
  ['home', '概念店'],
  ['frame', '电子相框'],
  ['gallery', '艺术画廊'],
  ['living', '艺术选物'],
  ['atelier', '万象艺境'],
  ['studio', '洛洛有艺'],
]
function Header({ active }) {
  const { store } = useContext(Context)
  return (
    <header className="header">
      <button className="brand" data-page="home" aria-label="PIXRORO 万象洛洛 首页">
        <img src="/assets/logo.webp" alt="PIXRORO" />
        <span>万象洛洛 · ART & LIFESTYLE</span>
      </button>
      <nav aria-label="主要导航">
        {menu.map(([id, label]) => (
          <button key={id} data-page={id} className={active === id ? 'active' : ''}>
            {label}
          </button>
        ))}
      </nav>
      <div className="header-actions">
        <button className="icon-btn" data-page="my" title="私人画廊">
          ♡ <span>我的画廊</span>
        </button>
        <button className="dark compact" data-page="shop">
          快速浏览
        </button>
        <Account store={store} />
      </div>
    </header>
  )
}
function Footer() {
  return (
    <>
      <footer>
        <div className="footer-brand">
          <img src="/assets/logo.webp" alt="PIXRORO" />
          <span>万象洛洛 · ART IN YOUR EVERYDAY LIFE</span>
        </div>
        <p>官网免费体验。作品、商品与服务为概念示例；交易统一规划在微信小程序，尚未开通。</p>
        <a href="/center">账号中心</a>
        <button data-action="mini">微信小程序</button>
        <button data-action="artist">驻馆艺术家合作</button>
        <button data-action="artistdashboard">艺术家中心</button>
        <button data-action="help">服务与导览</button>
        <button data-page="home">返回店铺</button>
      </footer>
      <button className="pis-float" data-action="help" aria-label="PIX 皮斯 网站导览与客服">
        <span className="pis-avatar" aria-hidden="true"></span>
        <span>
          <b>PIX 皮斯</b>
          <small>导览与客服</small>
        </span>
      </button>
    </>
  )
}
function Dialog({ content, close }) {
  return (
    <dialog
      id="modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <button className="close" aria-label="关闭" id="closeModal" onClick={close}>
        ×
      </button>
      <div id="modalContent">{parse(content)}</div>
    </dialog>
  )
}
export function Room({ id }) {
  const { store } = useContext(Context)
  return (
    <main id="app">
      {parse(store.view(id), {
        replace: (node) => (node.attribs?.['data-publications'] ? <Publications kind={id} /> : undefined),
      })}
      {id === 'gallery' && <Resident />}
    </main>
  )
}
export default function Storefront({ children }) {
  const router = useRouter()
  const active = usePathname().slice(1) || 'home'
  const [revision, redraw] = useReducer((n) => n + 1, 0)
  const [content, show] = useState('')
  const [store] = useState(() => createStore((path) => router.push(path), redraw, show))
  useEffect(() => {
    const hash = location.hash.slice(1)
    if (['home', 'hall', 'frame', 'gallery', 'living', 'atelier', 'studio', 'my', 'shop'].includes(hash))
      router.replace(hash === 'home' ? '/' : '/' + hash)
    return () => clearTimeout(window.toTimer)
  }, [store, router])
  useEffect(() => {
    document.getElementById('modal')?.close()
  }, [active])
  return (
    <Context.Provider value={{ store, revision }}>
      <div
        style={{ display: 'contents' }}
        onClick={store.click}
        onInput={store.input}
        onChange={store.change}
      >
        <Header active={active} />
        {children}
        <Footer />
        <Dialog content={content} close={store.close} />
        <div id="toast" role="status" aria-live="polite" />
      </div>
    </Context.Provider>
  )
}
