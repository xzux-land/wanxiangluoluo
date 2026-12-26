'use client'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'

const messages = {
  welcome: '注册成功，欢迎来到万象洛洛',
  success: '登录成功，欢迎回来',
  cancelled: '你已取消微信授权，可重新扫码。',
  expired: '本次登录已过期，请重新扫码。',
  failed: '暂时无法登录，请稍后重试。',
}
function WeChat() {
  return (
    <svg width="23" height="23" viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">
      <path d="M13 4C6.7 4 2 8 2 13c0 3 1.7 5.5 4.4 7.3L5.3 24l4-2.2 3 .5C10 16.2 16 10.3 23.5 11 22.3 7 18 4 13 4Z" />
      <path d="M30 20c0-4.3-3.6-7.7-8.5-7.7S13 15.7 13 20s4 7.6 8.5 7.6l3-.4 3.5 1.9-.9-3.2Q30 23.5 30 20Z" />
      {[
        [9, 11],
        [17, 11],
        [19, 18],
        [25, 18],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="1.3" fill="#343432" />
      ))}
    </svg>
  )
}

export default function Account({ store }) {
  const dialog = useRef(null)
  const path = usePathname()
  const [session, setSession] = useState({})
  const [notice, setNotice] = useState('')
  useEffect(() => {
    const url = new URL(location.href)
    const result = url.searchParams.get('auth')
    if (url.searchParams.has('login') || result) {
      setNotice(messages[result] || '')
      dialog.current.showModal()
      url.searchParams.delete('login')
      url.searchParams.delete('auth')
      history.replaceState(history.state, '', url)
    }
    const controller = new AbortController()
    async function refresh() {
      try {
        const res = await fetch('/api/auth/session', { cache: 'no-store', signal: controller.signal })
        if (!res.ok) throw Error()
        const data = await res.json()
        setSession(data)
        store.hydrate(data.uid)
      } catch {
        if (!controller.signal.aborted) {
          setSession({ mode: 'disabled' })
          setNotice('连接失败，请刷新页面重试。')
        }
      }
    }
    refresh()
    const sync = () => {
      if (!document.hidden) refresh()
    }
    document.addEventListener('visibilitychange', sync)
    return () => {
      controller.abort()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [store])
  async function logout() {
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' })
      if (!res.ok) throw Error()
      location.replace(path)
    } catch {
      setNotice('退出失败，请稍后再试。')
    }
  }
  const demo = session.mode === 'demo'
  const logged = !!session.uid
  return (
    <>
      <button className="account-entry" onClick={() => dialog.current.showModal()}>
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="7.5" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </svg>
        {logged ? (
          '我的账号'
        ) : (
          <>
            登录<span> / 注册</span>
          </>
        )}
      </button>
      <dialog
        className="account"
        ref={dialog}
        aria-labelledby="account-title"
        onClose={() => setNotice('')}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current.close()
        }}
      >
        <div className="account-body">
          <button className="account-x" aria-label="关闭" onClick={() => dialog.current.close()}>
            ×
          </button>
          <div className="account-art">
            <img src="/assets/logo.webp" alt="Pixroro" />
            <p>让艺术，住进每一天。</p>
            <img alt="" src="/assets/team-uniform.png" />
          </div>
          <div className="account-copy">
            <span className="eyebrow">PIXRORO · {logged ? 'MY ACCOUNT' : 'WELCOME'}</span>
            <h2 id="account-title">{logged ? '我的万象洛洛' : '登录 / 注册'}</h2>
            {notice && <p role="status">{notice}</p>}
            {logged ? (
              <>
                <p>
                  {demo ? '本地体验账号' : '微信已授权'} · ID {session.uid.slice(0, 8)}
                </p>
                <button
                  className="dark"
                  data-page={path === '/operations' ? undefined : 'my'}
                  onClick={() => dialog.current.close()}
                >
                  {path === '/operations' ? '继续访问后台' : '进入我的画廊'}
                </button>
                <a className="center-entry" href="/center">
                  账号中心 · 订单与服务
                </a>
                <button className="account-skip" onClick={logout}>
                  退出登录
                </button>
                <small>登录后收藏与相框搭配随账号保存。</small>
              </>
            ) : (
              <>
                <p>
                  使用微信扫一扫，在手机上确认授权。
                  <br />
                  首次授权将自动创建万象洛洛账号。
                </p>
                <form method="post" action={'/api/auth/start?from=' + encodeURIComponent(path)}>
                  <button className="dark" disabled={!demo && session.mode !== 'wechat'}>
                    <WeChat />
                    {demo
                      ? '模拟微信授权'
                      : session.mode === 'disabled'
                        ? '微信登录暂未开放'
                        : '微信扫码登录'}
                  </button>
                </form>
                <button className="account-skip" onClick={() => dialog.current.close()}>
                  先逛一逛
                </button>
                <small>
                  {demo ? '本地预览 · 不会读取真实微信信息' : '仅使用微信身份标识识别账号，无需设置密码。'}
                </small>
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  )
}
