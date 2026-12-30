import { choices } from './choices.mjs'
import { api } from './client.mjs'
import { arts, products as initial, finishes, scenes, sceneName, packPrices } from './catalog.mjs'
// One state container per mounted store, never shared between server requests.
export function createStore(navigate, render, show) {
  let ready = false,
    prefix = '',
    products = initial,
    intent = null,
    busy = false
  async function sync() {
    if (!prefix || busy) return
    const data = await api('me/gallery')
    favorites = data.favorites
    saved = data.configs
    intent = data.intent
    render()
  }
  async function mutate(path, method, data) {
    if (busy) return
    busy = true
    try {
      await api(path, method, data)
      busy = false
      await sync()
      return true
    } catch (e) {
      notify(e.message)
      return false
    } finally {
      busy = false
    }
  }

  const $ = (s) => document.querySelector(s)
  const rooms = [
    {
      id: 'hall',
      cn: '中央艺术展厅',
      en: 'THE ART HALL',
      desc: '环形展墙，探索本期艺术主题。',
      pos: '0% 0%',
    },
    {
      id: 'frame',
      cn: '电子相框体验馆',
      en: 'FRAME STUDIO',
      desc: '自由搭配边框、画面与居家场景。',
      pos: '100% 0%',
    },
    {
      id: 'gallery',
      cn: '签约艺术家画廊',
      en: 'ARTIST GALLERY',
      desc: '欣赏插画、摄影与数字艺术。',
      pos: '0% 50%',
    },
    {
      id: 'studio',
      cn: '洛洛有艺',
      en: 'CREATOR STUDIO',
      desc: '笔刷、素材与智能创作工具。',
      pos: '100% 50%',
    },
    {
      id: 'atelier',
      cn: '万象艺境',
      en: 'ART ATELIER',
      desc: '高端艺术定制、私人空间与企业艺术服务。',
      pos: '50% 50%',
    },
    {
      id: 'living',
      cn: '艺术生活选物店',
      en: 'ART LIFESTYLE',
      desc: '发现从画作延伸至生活的设计。',
      pos: '0% 100%',
    },
    {
      id: 'my',
      cn: '我的私人画廊',
      en: 'MY GALLERY',
      desc: '收藏作品、管理搭配与个人照片。',
      pos: '100% 100%',
    },
  ]
  let state = {
    finish: 'walnut',
    art: 'a1',
    size: '10',
    orient: 'landscape',
    room: 'living',
    capacity: '16',
    pack: '50',
    theme: '自由混搭',
    upload: null,
    source: 'platform',
  }
  let favorites = load('pix-favs', []),
    saved = load('pix-config', []),
    uploads = [],
    page = 'home',
    shopCat = '全部',
    query = '',
    galleryFilter = '全部'
  function load(k, d) {
    if (!ready) return d
    try {
      return JSON.parse(localStorage.getItem(prefix + k)) ?? d
    } catch {
      return d
    }
  }
  function store(k, v) {
    try {
      localStorage.setItem(prefix + k, JSON.stringify(v))
    } catch {}
  }
  function esc(s) {
    return String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    )
  }
  function artStyle(id) {
    return 'background-position:' + (arts.find((a) => a.id === id)?.pos || '0% 0%')
  }
  function artBox(id) {
    return '<div class="artwork" style="' + artStyle(id) + '"></div>'
  }
  function notify(s) {
    $('#toast').textContent = s
    $('#toast').classList.add('show')
    clearTimeout(window.toTimer)
    window.toTimer = setTimeout(() => $('#toast').classList.remove('show'), 2500)
  }

  function open(content) {
    show(content)
    if (!$('#modal').open) $('#modal').showModal()
  }
  function close() {
    $('#modal').close()
  }

  function go(id) {
    if (!Object.hasOwn(views, id)) return
    if (typeof document !== 'undefined' && $('#modal').open) close()
    navigate(id === 'home' ? '/' : '/' + id)
    if (typeof window !== 'undefined') window.scrollTo(0, 0)
  }
  function demo() {
    return '<div class="demo"><span>官网免费开放 · 艺术体验</span><span>商品及服务为概念示例；微信小程序交易入口待接入</span></div>'
  }
  function roomCards() {
    return (
      '<div class="room-grid">' +
      rooms
        .map(
          (r) =>
            '<button class="room" data-page="' +
            r.id +
            '"><div class="scene-img ' +
            (r.id === 'atelier' ? 'atelier-scene' : '') +
            '" style="background-position:' +
            r.pos +
            '"></div><div class="room-body"><span class="eyebrow">' +
            r.en +
            '</span><h3>' +
            r.cn +
            '</h3><p>' +
            r.desc +
            '</p></div></button>',
        )
        .join('') +
      '</div>'
    )
  }
  function hot(id, cn, en, x, y) {
    return (
      '<button class="hotspot" data-page="' +
      id +
      '" style="left:' +
      x +
      '%;top:' +
      y +
      '%" aria-label="' +
      cn +
      '"><span class="pulse">+</span><span class="point-label">' +
      cn +
      '<small>' +
      en +
      '</small></span></button>'
    )
  }
  function home() {
    return (
      '<section class="hero entrance-hero" aria-label="PIXRORO 店铺入口"><div class="hero-image"></div>' +
      hot('frame', '相框体验馆', 'FRAME STUDIO', 15, 57) +
      hot('gallery', '艺术家画廊', 'ARTIST GALLERY', 31, 43) +
      hot('studio', '洛洛有艺', 'CREATOR STUDIO', 85, 38) +
      hot('atelier', '万象艺境', 'ART ATELIER', 67, 40) +
      hot('living', '生活选物', 'ART LIFESTYLE', 84, 68) +
      '<button class="hotspot" data-action="help" style="left:51%;top:80%" aria-label="洛洛接待台"><span class="pulse">+</span><span class="point-label">洛洛接待台<small>CONCIERGE</small></span></button></section><section class="entrance-message"><div class="entrance-text"><span class="eyebrow">ART IN YOUR EVERYDAY LIFE</span><h1>一座不打烊的展览馆</h1><p>让艺术，住进每一天。让美学，变成小日常。</p></div><div class="entrance-actions"><button class="primary" data-page="hall">进入环形展厅</button><button class="entrance-browse" data-page="shop">快速浏览</button><span>点击店景中的热点，探索不同展区</span></div></section><nav class="mobile-points entrance-nav" aria-label="展区快捷导览">' +
      [
        ['hall', '中央展厅'],
        ['frame', '电子相框'],
        ['gallery', '艺术画廊'],
        ['living', '艺术选物'],
        ['atelier', '万象艺境'],
        ['studio', '洛洛有艺'],
      ]
        .map(([id, label]) => '<button data-page="' + id + '">' + label + '</button>')
        .join('') +
      '</nav><section class="section entrance-rooms"><div class="section-heading"><div><span class="eyebrow">EXPLORE THE STORE</span><h2>发现你的艺术空间</h2></div><p>从收藏一幅作品到创作自己的作品，让每一次选择成为生活的一部分。</p></div>' +
      roomCards() +
      '</section>' +
      v2Home() +
      '<section class="concierge"><img src="/assets/team-uniform.png" alt="穿品牌工作背心的服务团队：银灰凯蒂、戴画家帽的店长洛洛、奶咖皮斯"><div><span class="eyebrow">PIXRORO CONCIERGE</span><h2>艺术有格调，生活有趣味。</h2><div class="role-list"><div><b>Candy 凯蒂</b><span>银灰 · 技术顾问</span></div><div><b>RORO 洛洛</b><span>焦糖棕 · 门店店长 / 生活艺术顾问</span></div><div><b>PIX 皮斯</b><span>奶咖 · 导览与客服</span></div></div><button class="outline" data-action="help">遇见我们的服务团队</button></div></section>'
    )
  }
  function intro(id) {
    let r = rooms.find((x) => x.id === id)
    return (
      demo() +
      '<div class="page-intro"><div><span class="eyebrow">' +
      r.en +
      '</span><h1>' +
      r.cn +
      '</h1><p>' +
      r.desc +
      '</p></div><button class="outline" data-page="home">返回概念店</button></div>'
    )
  }
  function banner(id) {
    const r = rooms.find((x) => x.id === id)
    return (
      '<div class="room-banner scene-img ' +
      (id === 'hall' ? 'hall-real' : id === 'atelier' ? 'atelier-scene' : '') +
      '" style="background-position:' +
      r.pos +
      '"><div><h2>' +
      r.cn +
      '</h2><p>' +
      r.desc +
      '</p></div></div>'
    )
  }
  function photo(p) {
    if (p.kind === 'sketch') return '<img src="' + p.src + '" alt="' + p.name + '">'
    if (p.kind === 'frame')
      return '<div class="mini-frame" style="background:' + p.color + '">' + artBox(p.art) + '</div>'
    if (p.kind === 'phone' || p.kind === 'print')
      return '<div class="' + p.kind + '">' + artBox(p.art) + '</div>'
    if (p.kind === 'brush') return '<div class="brush">Watercolor<br>Brush Studio</div>'
    return artBox(p.id)
  }
  function card(p) {
    return (
      '<article class="product"><button class="product-photo" data-detail="' +
      p.id +
      '" aria-label="查看 ' +
      p.name +
      '">' +
      photo(p) +
      '</button><div class="product-content"><small>' +
      p.cat +
      ' · 演示</small><h3>' +
      p.name +
      '</h3><p>' +
      p.desc +
      '</p><div class="product-actions"><button class="outline" data-detail="' +
      p.id +
      '">查看详情</button><button class="outline heart" data-fav="' +
      p.id +
      '" aria-label="收藏 ' +
      p.name +
      '">' +
      (favorites.includes(p.id) ? '♥' : '♡') +
      '</button></div></div></article>'
    )
  }
  function cards(list) {
    return list.length
      ? '<div class="product-grid">' + list.map(card).join('') + '</div>'
      : '<div class="empty">没有符合条件的项目。</div>'
  }
  function hall() {
    return (
      intro('hall') +
      banner('hall') +
      '<section class="section"><div class="section-heading"><div class="eyebrow">CURATED ART / 本期策展</div><button class="outline" data-page="gallery">探索作品</button></div><h2 style="margin-bottom:22px">自然、色彩与生活</h2>' +
      cards(products.filter((p) => p.cat === '艺术')) +
      '</section><section class="section"><div class="section-heading"><h2>探索其他展区</h2></div>' +
      roomCards() +
      '</section>'
    )
  }
  function options(key, values) {
    return (
      '<div class="choices">' +
      values
        .map(
          ([val, label]) =>
            '<button class="choice ' +
            (state[key] === val ? 'selected' : '') +
            '" data-config="' +
            key +
            '" data-value="' +
            val +
            '" aria-pressed="' +
            (state[key] === val) +
            '">' +
            label +
            '</button>',
        )
        .join('') +
      '</div>'
    )
  }
  function frame() {
    const f = finishes.find((x) => x[0] === state.finish)
    return (
      intro('frame') +
      `<section class="section frame-lab">
        <div class="preview">
          <div class="roompreview interior ${state.room}" style="background-position:${scenes.find(x => x.id === state.room).position}">
          <div class="displayframe ` +
      (state.orient === 'portrait' ? 'portrait' : '') +
      '" style="background:' +
      f[2] +
      ';' +
      (state.orient === 'portrait'
        ? 'width:' + { 10: 24, 13: 29, 15: 34 }[state.size] + '%'
        : 'width:' + { 10: 40, 13: 49, 15: 58 }[state.size] + '%') +
      '"><div class="screen">' +
      (state.source === 'personal' && state.upload
        ? '<img src="' + state.upload + '" alt="个人上传作品">'
        : artBox(state.art)) +
      '</div></div></div><div class="preview-info" aria-live="polite"><b>' + sceneName(state.room) + ' · ' +
      f[1] +
      ' · ' +
      sizeLabel(state.size) +
      ' 英寸</b><span class="muted">' +
      (state.source === 'personal' ? '个人照片' : arts.find((a) => a.id === state.art).name) +
      ' · ' +
      (state.orient === 'portrait' ? '竖放' : '横放') +
      `</span></div>
        <div class="scene-strip" role="group" aria-label="空间预览">
          ${scenes.map(({id,name,position}) => `
            <button data-config="room" data-value="${id}" aria-pressed="${id === state.room}">
              <span class="interior" style="background-position:${position}"></span>${name}
            </button>`).join('')}
        </div>
        <details class="annual"><summary>B 套餐 · 艺术家年度会员　¥899 / 首年</summary>
          <p>首年赠 10.1 吋电子相框，全年可浏览超过 100 张作品，每月更新 10 张。升级费用和次年续费待定。</p>
          <button class="outline" data-action="member">了解会员购买安排</button>
        </details>
        </div>
        <div class="panel"><span class="eyebrow">A 套餐 · 自主选配</span><h3>我的私人展览馆</h3>
        <p class="muted">空间、尺寸与外观为模拟效果，请以实物为准。</p>
        <div class="control"><label>边框材质</label><div class="choices swatches">` +
      finishes
        .map(
          ([id, n, c]) =>
            '<button class="choice ' +
            (id === state.finish ? 'selected' : '') +
            '" data-config="finish" data-value="' +
            id +
            '"><span class="swatch" style="background:' +
            c +
            '"></span>' +
            n +
            '</button>',
        )
        .join('') +
      '</div></div><div class="control"><label>显示尺寸</label>' +
      options('size', [
        ['10', '10.1 吋'],
        ['13', '13 吋（示意）'],
        ['15', '15.6 吋'],
      ]) +
      '</div><div class="control"><label>储存容量</label>' +
      options('capacity', [
        ['16', '16GB'],
        ['32', '32GB（加价待定）'],
      ]) +
      '</div><div class="control"><label>显示方向</label>' +
      options('orient', [
        ['landscape', '横放'],
        ['portrait', '竖放'],
      ]) +
      '</div><div class="control"><label>内容来源</label>' +
      options('source', [
        ['platform', '平台素材'],
        ['artist', '艺术家示例'],
        ['personal', '个人照片'],
      ]) +
      (state.source === 'personal'
        ? '<label class="upload">选择本地图片，图片仅在本次浏览器会话预览。<input id="upload" type="file" accept="image/*"></label>'
        : '<div class="artchoices" style="margin-top:8px">' +
          arts
            .map(
              (a) =>
                '<button class="choice ' +
                (state.art === a.id ? 'selected' : '') +
                '" data-config="art" data-value="' +
                a.id +
                '">' +
                artBox(a.id) +
                a.name +
                '</button>',
            )
            .join('') +
          '</div>') +
      '</div>' +
      packControls() +
      '<div class="action-row"><button class="outline" data-action="saveconfig">保存搭配</button><button class="primary" data-action="reserve">保存预售意向</button></div><p class="source-note">A套餐采用供应商原有APP，由用户自行上传授权素材包；不开发新APP。游客意向仅保存在本机，登录后可保存至账号，不构成订单，正式预售及交付日期待确认。</p></div></section><section class="section"><div class="section-heading"><h2>探索相框系列</h2></div>' +
      cards(products.filter((p) => p.cat === '相框')) +
      '</section>'
    )
  }
  function gallery() {
    let list = products.filter(
      (p) => p.cat === '艺术' && (galleryFilter === '全部' || p.type === galleryFilter),
    )
    return (
      intro('gallery') +
      banner('gallery') +
      '<div data-publications="gallery"></div>' +
      '<section class="section"><div class="artist"><div><span class="eyebrow">ARTIST EDITION</span><h3>艺术家展墙 · 概念展览</h3><p class="muted">作品为示例图，真实签约与授权信息待接入。</p></div><button class="outline" data-action="artist">艺术家合作咨询</button></div><div class="toolbar">' +
      ['全部', ...choices.gallery.type]
        .map(
          (t) =>
            '<button class="tab ' +
            (t === galleryFilter ? 'active' : '') +
            '" data-filter="' +
            t +
            '">' +
            t +
            '</button>',
        )
        .join('') +
      '</div>' +
      cards(list) +
      '</section>' +
      bSection() +
      '<section class="section">' +
      artistSection() +
      '</section>'
    )
  }
  const services = [
    {
      id: 'private',
      name: '私人艺术定制',
      desc: '专属插画、纪念作品与私人收藏方案。',
      detail: '选择希望展示的题材、作品风格、用途及相框规格，形成专属创作方向。',
    },
    {
      id: 'home',
      name: '私宅艺术搭配',
      desc: '让收藏、家具与空间光线相互协调。',
      detail: '根据室内空间、色彩、墙面及陈列方式，规划数字艺术及实体作品。',
    },
    {
      id: 'business',
      name: '企业艺术服务',
      desc: '办公空间、品牌联名与企业礼赠。',
      detail: '提出品牌主题、空间布局及礼赠需求，规划艺术内容与展示方案。',
    },
    {
      id: 'hospitality',
      name: '酒店与商业空间',
      desc: '酒店、民宿、餐厅的数字艺术呈现。',
      detail: '根据空间氛围与客群，设计作品系列及定期更换概念。',
    },
    {
      id: 'license',
      name: '艺术授权合作',
      desc: '艺术主题、商业展览与联名产品。',
      detail: '说明授权用途、地域、期限和使用范围，待双方正式确认授权条件。',
    },
    {
      id: 'gift',
      name: '企业礼赠与定制',
      desc: '电子相框及艺术礼品的品牌方案。',
      detail: '根据活动主题、数量、预算范围及期望交付时间，形成定制需求。',
    },
  ]
  function atelier() {
    return (
      intro('atelier') +
      banner('atelier') +
      '<section class="section atelier-section"><div class="section-heading"><div><span class="eyebrow">PRIVATE & COMMERCIAL ART</span><h2>让艺术，赋予空间更多可能。</h2></div><p>从私人收藏到企业艺术空间，按需提供概念方案。正式服务仍在筹备。</p></div><div class="service-grid">' +
      services
        .map(
          (x) =>
            '<button class="service-card" data-service="' +
            x.id +
            '"><h3>' +
            x.name +
            '</h3><p>' +
            x.desc +
            '</p><span>了解服务</span></button>',
        )
        .join('') +
      '</div></section>'
    )
  }
  function service(id) {
    const x = services.find((s) => s.id === id)
    if (!x) return
    open(
      '<span class="eyebrow">ART ATELIER</span><h2>' +
        x.name +
        '</h2><p>' +
        x.detail +
        '</p><p class="muted">提交后可在账号中心查看回复。</p><div class="control"><label for="briefKind">服务类型</label><select id="briefKind">' +
        services
          .map((s) => '<option' + (s.id === id ? ' selected' : '') + '>' + s.name + '</option>')
          .join('') +
        '</select></div><div class="control"><label for="briefArea">空间及项目</label><input id="briefArea" placeholder="如：民宿公共空间、企业会议室"></div><div class="control"><label for="briefNotes">需求说明</label><textarea id="briefNotes" rows="4" placeholder="风格、用途、数量、预算等（必填）"></textarea></div><button class="dark" data-action="sendbrief">提交需求</button> <button class="outline" style="margin-top:16px" data-action="copybrief">复制项目需求</button>',
    )
  }
  const palettes = {
    natural: ['#F4E7D3', '#A66B43', '#686F55', '#C5AB87', '#343432'],
    ink: ['#F1EFE8', '#929598', '#393D3D', '#A7AAA1', '#B4A08B'],
    modern: ['#E7E3DA', '#C17258', '#B6AB81', '#506969', '#323331'],
  }
  let palette = 'natural'
  function studio() {
    return (
      intro('studio') +
      banner('studio') +
      '<div data-publications="studio"></div>' +
      '<section class="section"><div class="section-heading"><h2>洛洛有艺 · 不打烊的展览馆</h2></div><div class="v2-note"><img class="v2-team" src="/assets/team-uniform.png" alt="RORO、PIX、Candy 服务团队"><p>RORO 洛洛带你看展，PIX 皮斯介绍免费逛展与选配，Candy 凯蒂分享创作与技术体验。品牌短视频系列筹备中。</p></div></section>' +
      '<section class="section"><div class="section-heading"><div><span class="eyebrow">CREATIVE MATERIALS</span><h2>让创意，自由生长。</h2></div><p>笔刷、线稿与设计参考；购买及下载规划在微信小程序。</p></div>' +
      cards(products.filter((p) => p.cat === '素材')) +
      brushSection() +
      '</section><section class="section tools-section"><div class="section-heading"><div><span class="eyebrow">CREATIVE TOOLS</span><h2>智能创作工具</h2></div><p>先体验配色灵感；其他 AI 图像及创作应用待接入。</p></div><div class="palette-panel"><div><h3>配色灵感板</h3><p class="muted">选择风格，点击色块复制色号。</p><div class="toolbar">' +
      [
        ['natural', '自然暖调'],
        ['ink', '东方墨色'],
        ['modern', '现代艺术'],
      ]
        .map(
          ([k, v]) =>
            '<button class="tab ' +
            (palette === k ? 'active' : '') +
            '" data-palette="' +
            k +
            '">' +
            v +
            '</button>',
        )
        .join('') +
      '</div><div class="palette-colors">' +
      palettes[palette]
        .map(
          (c) =>
            '<button class="palette-color" data-copy="' +
            c +
            '"><span style="background:' +
            c +
            '"></span>' +
            c +
            '</button>',
        )
        .join('') +
      '</div><p class="source-note">配色为预设示例，暂非 AI 生成。</p></div><div class="tool-upcoming"><h3>后续智能应用</h3><p>图像处理 · 智能构图 · 创作辅助 · 素材分类</p><span>筹备中</span></div></div></section>'
    )
  }
  function living() {
    return (
      intro('living') +
      banner('living') +
      '<section class="section"><div class="section-heading"><div><span class="eyebrow">ARTIST GOODS</span><h2>把喜欢的作品带回家</h2></div><p>艺术作品与生活用品相互连接，示例设计不代表已授权生产。</p></div>' +
      cards(products.filter((p) => p.cat === '周边')) +
      '<div class="v2-note"><h3>签约艺术家版画 ¥488起</h3><p>授权作品、尺寸及正式交付待确认。第二年起可推出艺术家往期作品画集。</p></div>' +
      brushSection() +
      '</section>'
    )
  }
  function my() {
    return (
      intro('my') +
      '<div class="account-link"><a href="/center">账号中心 · 订单、照片与服务记录 →</a></div>' +
      reservationSection() +
      '<section class="section"><div class="section-heading"><div><span class="eyebrow">YOUR COLLECTION</span><h2>我的收藏</h2></div><button class="outline" data-page="gallery">寻找艺术作品</button></div>' +
      (favorites.length
        ? cards(products.filter((p) => favorites.includes(p.id)))
        : '<div class="empty">暂未收藏作品，点击商品上的心形图标即可添加。</div>') +
      '<div class="section-heading" style="margin-top:32px"><h2>相框搭配</h2><button class="outline" data-page="frame">创建搭配</button></div>' +
      (saved.length
        ? '<div class="room-grid">' +
          saved
            .map(
              (s, i) =>
                '<div class="product"><div class="product-photo"><div class="mini-frame" style="background:' +
                finishes.find((f) => f[0] === s.finish)[2] +
                '">' +
                artBox(s.art) +
                '</div></div><div class="product-content"><h3>' +
                finishes.find((f) => f[0] === s.finish)[1] +
                ' · ' +
                sceneName(s.room) + ' · ' + sizeLabel(s.size) +
                '英寸</h3><p>' +
                arts.find((a) => a.id === s.art).name +
                ' · ' +
                (s.orient === 'portrait' ? '竖放' : '横放') +
                ' · ' +
                (s.capacity || '16') +
                'GB · ' +
                (s.pack || '50') +
                '张</p><div class="product-actions"><button class="outline" data-load="' +
                i +
                '">重新搭配</button><button class="outline" data-removeconfig="' +
                i +
                '">移除</button></div></div></div>',
            )
            .join('') +
          '</div>'
        : '<div class="empty">还没有保存搭配。</div>') +
      '<div class="section-heading" style="margin-top:32px"><h2>我的照片</h2></div><label class="upload">添加个人图片（本次会话预览，不上传服务器）<input type="file" id="myUpload" accept="image/*" multiple></label><div class="product-grid" style="margin-top:15px">' +
      uploads
        .map(
          (u, i) =>
            '<article class="product"><div class="product-photo"><img src="' +
            u +
            '" alt="私人照片"></div><div class="product-content"><button class="outline" data-uploadindex="' +
            i +
            '">在相框中展示</button><button data-removeupload="' +
            i +
            '">删除</button></div></article>',
        )
        .join('') +
      '</div><p class="source-note">' +
      (prefix ? '收藏与相框搭配已开启账号同步。' : '游客收藏与搭配仅保存在本机。') +
      '</p></section>'
    )
  }
  function shop() {
    const list = products.filter(
      (p) =>
        (shopCat === '全部' || p.cat === shopCat) &&
        (!query || [p.name, p.desc, p.cat].join(' ').toLowerCase().includes(query.toLowerCase())),
    )
    return (
      demo() +
      '<div class="page-intro"><div><span class="eyebrow">PIXRORO COLLECTION</span><h1>快速浏览</h1><p>按商品与作品类型浏览，无需经过虚拟展厅。</p></div><button class="outline" data-page="home">沉浸式逛店</button></div><section class="section"><div class="toolbar">' +
      ['全部', '相框', '艺术', '素材', '周边']
        .map(
          (t) =>
            '<button class="tab ' +
            (shopCat === t ? 'active' : '') +
            '" data-shopcat="' +
            t +
            '">' +
            t +
            '</button>',
        )
        .join('') +
      '<input id="search" placeholder="搜索商品、画作或素材" aria-label="搜索商品" value="' +
      esc(query) +
      '"></div><p class="muted" style="margin-bottom:15px" id="resultCount">' +
      list.length +
      ' 项演示商品</p><div id="shopResults">' +
      cards(list) +
      '</div></section>'
    )
  }

  function sizeLabel(s) {
    return s === '10' ? '10.1' : s === '15' ? '15.6' : s
  }
  function packControls() {
    return (
      '<div class="control"><label>展览风格</label>' +
      options('theme', [
        ['自由混搭', '自由混搭'],
        ['东方美学', '东方美学'],
        ['西方经典', '西方经典'],
        ['摄影', '摄影'],
        ['插画', '插画'],
      ]) +
      '</div><div class="control"><label>作品素材包（人民币）</label>' +
      options(
        'pack',
        Object.entries(packPrices).map(([k, v]) => [k, k + '张 ¥' + v]),
      ) +
      `</div><div class="v2-price" aria-live="polite">
        <span>基础相框（10.1 吋 / 16GB）<b>¥499 起</b></span>
        <span>${state.theme} · ${state.pack} 张素材包<b>¥${packPrices[state.pack]}</b></span>
        <strong>合计 ¥` +
      (499 + packPrices[state.pack]) +
      ' 起</strong><small>' +
      (state.size !== '10' || state.capacity !== '16' ? '所选尺寸或容量的升级费待确认，未计入合计。' : '') +
      '以上为参考价，预售筹备中。当前仅提供 4 幅示例画作。</small></div>'
    )
  }
  async function reserve() {
    let f = finishes.find((x) => x[0] === state.finish),
      t = {
        id: 'CFG-' + Date.now().toString(36).toUpperCase(),
        finish: f[1],
        size: sizeLabel(state.size),
        capacity: state.capacity,
        room: state.room,
        theme: state.theme,
        pack: state.pack,
        price: 499 + packPrices[state.pack],
        art:
          state.source === 'personal' ? '个人照片（不保存图片）' : arts.find((a) => a.id === state.art).name,
      }
    if (prefix) {
      if (!(await mutate('intents', 'POST', { ...saveState(), source: state.source }))) return
      t = intent
    } else store('pix-intent', t)
    open(
      '<span class="eyebrow">PRIVATE GALLERY</span><h2>你的专属展览方案</h2><p>' +
        (prefix ? '已保存至账号，不会产生订单。' : '已保存在本机浏览器，不会产生订单。') +
        '</p>' +
        intentText(t) +
        '<div class="action-row"><button class="outline" data-copy="' +
        esc(intentPlain(t)) +
        '">复制方案</button><button class="primary" data-page="my">查看我的画廊</button></div><p class="source-note">正式预售、交付时间、库存及支付待微信小程序开通。</p>',
    )
  }
  function intentPlain(t) {
    return (
      'PIXRORO ' +
      t.id +
      ' · ' +
      (t.room ? sceneName(t.room) + ' / ' : '') + t.finish +
      ' / ' +
      t.size +
      '吋 / ' +
      t.capacity +
      'GB / ' +
      t.theme +
      ' / ' +
      t.pack +
      '张 · ¥' +
      t.price +
      '起（参考价，非订单）'
    )
  }
  function intentText(t) {
    return (
      '<div class="v2-note"><b>' +
      esc(t.id) +
      '</b><p>' +
      (t.room ? sceneName(t.room) + ' · ' : '') + esc(t.finish) +
      ' · ' +
      esc(t.size) +
      '吋 · ' +
      esc(t.capacity) +
      'GB · ' +
      esc(t.theme) +
      ' · ' +
      esc(t.pack) +
      '张</p><strong>¥' +
      esc(t.price) +
      ' 起</strong><p class="muted">示例作品：' +
      esc(t.art) +
      '</p></div>'
    )
  }
  function reservationSection() {
    let t = prefix ? intent : load('pix-intent', null)
    return (
      '<section class="section"><div class="section-heading"><h2>我的专属展览方案</h2><button class="outline" data-page="frame">开始选配</button></div>' +
      (t
        ? intentText(t) +
          '<div class="action-row"><button class="outline" data-copy="' +
          esc(intentPlain(t)) +
          '">复制方案</button><button class="outline" data-action="clearintent">移除意向</button></div>'
        : '<p class="muted">尚未保存预售意向。</p>') +
      '</section>'
    )
  }
  function v2Home() {
    return '<section class="section v2-home"><div class="section-heading"><div><span class="eyebrow">PERSONAL EXHIBITION</span><h2>把喜欢的展览带回家</h2></div><p>免费欣赏与收藏，按自己的审美决定未来的专属展览。</p></div><div class="v2-grid"><article class="v2-card"><div class="scene-img" style="background-position:100% 0%"></div><div class="v2-body"><span class="eyebrow">A · 自主选配</span><h3>我的私人展览馆</h3><p>相框 ¥499起 · 25—200张素材包 · 预售筹备中</p><button class="primary" data-page="frame">开始选配体验</button></div></article><article class="v2-card"><div class="scene-img" style="background-position:0% 50%"></div><div class="v2-body"><span class="eyebrow">B · 驻馆艺术家</span><h3>艺术家年度展览馆</h3><p>首年 ¥899 · 年度浏览超过100张 · 每月更新10张</p><button class="outline" data-page="gallery">了解驻馆计划</button></div></article></div></section>'
  }
  function bSection() {
    return '<section class="section"><div class="v2-grid"><article class="v2-card"><div class="scene-img" style="background-position:0% 50%"></div><div class="v2-body"><span class="eyebrow">年度会员 · 筹备中</span><h2>艺术家专属展览馆</h2><p>年度浏览超过100张作品，每月更新10张。首年赠送10.1吋电子相框，15.6吋升级方案待定。使用原供应商的线上浏览设备。</p><div class="v2-price"><strong>¥899 / 首年</strong><small>首批艺术家展览与小程序购买尚未开放，当前示例画作不代表真实签约。</small></div><button class="outline" data-action="member">了解会员购买安排</button></div></article><article class="v2-card"><div class="v2-body"><h3>下一年度，让艺术持续</h3><p>第二年往期作品经授权可打包销售，续费权益及价格待确认。每位艺术家拟拥有专属展览链接与小程序码，正式接入后自动关联订单。</p><div class="v2-note">小程序购买码筹备中 · 暂无有效二维码</div><button class="outline" data-action="artist">了解艺术家合作</button></div></article></div></section>'
  }
  function artistSection() {
    return '<div class="v2-note artist-v2"><span class="eyebrow">PIXRORO ARTIST PROGRAM 2027</span><h2>首届驻馆艺术家计划</h2><p>首批计划招募8–10位艺术家，涵盖插画、摄影、油画、国画等。粉丝5,000起，基础合作作品50张起，每月更新10张。</p><div class="v2-grid"><div><h3>60% 艺术内容分润</h3><p>内容计价¥39.9×12；艺术家60%、PIXRORO 40%。作品存证服务标示价值¥28.8/张，实际成本¥15/张先扣除。存证不等同于著作权登记。</p></div><div><h3>5% 首年硬件奖励</h3><p>每位成交会员对应硬件奖励5%，基数待确认；第二年不再提供硬件奖励。往期作品授权打包销售与版画合作另行约定。</p></div></div><div class="action-row"><button class="primary" data-action="artistprep">查看入驻准备清单</button><button class="outline" data-action="artistdashboard">艺术家中心</button></div><p class="source-note">申请后可在艺术家中心查看审核结果，合作细则以签约为准。</p></div>'
  }
  function artistPrep() {
    return '<h2>驻馆合作准备清单</h2><p>准备个人简介、公开作品集、平台粉丝及互动信息、至少50张原创作品清单、作品权属说明与每月10张更新计划。签约前确认授权、存证、第二年画集及分润协议。</p><p class="muted"><a href="/center?tab=artist">提交驻馆申请 →</a></p>'
  }
  function artistDashboard() {
    return '<span class="eyebrow">ARTIST CENTER · 筹备中</span><h2>艺术家合作后台</h2><p>未来独立登录后仅可查看本人订单、会员、内容分润、首年硬件奖励、存证成本、待结算与已结算记录。</p><div class="v2-note"><b>仅查询及对账，不提供自主提现。</b><p>消费者统一在微信小程序付款，PIXRORO财务按协议审核并统一结算。<a href="/center?tab=artist">进入艺术家中心 →</a></p></div>'
  }
  function brushSection() {
    return '<div class="v2-note"><h3>数字笔刷 · 创作工具</h3><div class="v2-grid brush-grid"><div>试用 <b>¥9.9</b></div><div>单一组合 <b>¥19.9</b></div><div>打包组合 <b>¥39.9</b></div></div><p>组合越多可享优惠，具体规则待确认。正式购买与下载统一通过微信小程序。</p><button class="outline" data-action="brush">了解笔刷上新</button></div>'
  }

  function detail(id) {
    const p = products.find((x) => x.id === id)
    if (!p) return
    open(
      '<div class="product-photo" style="height:265px;margin-top:15px">' +
        photo(p) +
        '</div><span class="eyebrow">' +
        p.cat +
        ' · 演示样品</span><h2>' +
        p.name +
        '</h2><p>' +
        p.desc +
        '</p><p class="muted">本网站仅供免费预览。' +
        (p.available ? '¥' + (p.price / 100).toFixed(2) + ' · 库存 ' + p.stock : '当前尚未开放销售。') +
        '</p><div class="action-row">' +
        (p.kind === 'art' || p.kind === 'frame'
          ? '<button class="outline" data-try="' + id + '">在相框中预览</button>'
          : '') +
        '<button class="outline" data-fav="' +
        id +
        '">' +
        (favorites.includes(id) ? '取消收藏' : '收藏') +
        '</button><button class="primary" data-mini="' +
        id +
        '">前往小程序选购</button></div>',
    )
  }
  function help() {
    open(
      '<img class="chat-dogs" src="/assets/team-uniform.png" alt="穿品牌工作背心的 Candy 凯蒂、戴画家帽的 RORO 洛洛与 PIX 皮斯"><span class="eyebrow">PIXRORO CONCIERGE</span><h2>欢迎来到万象洛洛</h2><div class="guide-role"><h3>PIX 皮斯 · 网站导览与客服</h3><p>您好！我带您逛店，也可以帮您找到商品、小程序入口和咨询方式。</p><div class="assist-list"><button class="outline" data-page="home">参观概念店</button><button class="outline" data-page="shop">快速查找商品与素材</button><button class="outline" data-action="mini">购买与售后 · 微信小程序</button></div></div><div class="guide-role warm"><h3>RORO 洛洛 · 门店店长 / 生活艺术顾问</h3><p>欢迎！来挑选一件属于你的艺术吧。</p><div class="assist-list"><button class="outline" data-page="frame">相框体验与搭配</button><button class="outline" data-page="gallery">欣赏艺术作品</button><button class="outline" data-page="atelier">万象艺境 · 高端艺术服务</button></div></div><div class="guide-role cool"><h3>Candy 凯蒂 · 技术顾问</h3><p>请选择所需功能。我会为你省去不必要的步骤。</p><div class="assist-list"><button class="outline" data-page="my">个人照片与搭配收藏</button><button class="outline" data-page="studio">创作素材及智能工具</button><button class="outline" data-action="tech">相框操作说明</button></div></div><p class="muted"><a href="/center?tab=service">提交客服留言 →</a></p>',
    )
  }
  function mini(name = '') {
    open(
      '<span class="eyebrow">WECHAT MINI PROGRAM</span><h2>微信小程序选购</h2>' +
        (name ? '<p class="mini-product"><b>' + esc(name) + '</b></p>' : '') +
        '<p>PIXRORO 官网免费浏览与体验。商品购买、支付、订单、物流及售后统一在微信小程序处理。</p><div class="empty mini-await">正式小程序入口待接入<br><span class="muted">目前尚未提供有效的小程序码或商品链接，不会发生支付或订单。</span></div>' +
        (name ? '<button class="outline" data-copy="' + esc(name) + '">复制商品名称</button> ' : '') +
        '<button class="dark" data-page="shop">继续浏览</button>',
    )
  }
  function copyText(value) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(value)
        .then(() => notify('已复制'))
        .catch(() => notify('无法复制，请手动选择文字'))
    } else notify('请手动选择文字复制')
  }
  function saveState() {
    const { upload, ...s } = state
    return { ...s, source: s.source === 'personal' ? 'platform' : s.source }
  }

  async function click(e) {
    let b = e.target.closest('button')
    if (!b) return
    let d = b.dataset
    if (sceneName(d.scene)) {
      state.room = d.scene
      go('frame')
      return
    }
    if (d.page) {
      go(d.page)
      return
    }
    if (d.detail) {
      detail(d.detail)
      return
    }
    if (d.fav && prefix) {
      const added = !favorites.includes(d.fav)
      if (await mutate('me/favorites/' + d.fav, added ? 'PUT' : 'DELETE')) {
        notify(added ? '已收藏到私人画廊' : '已取消收藏')
        if ($('#modal').open) detailUpdate(d.fav)
      }
      return
    }
    if (d.fav) {
      favorites = favorites.includes(d.fav) ? favorites.filter((x) => x !== d.fav) : [...favorites, d.fav]
      store('pix-favs', favorites)
      notify(favorites.includes(d.fav) ? '已收藏到私人画廊' : '已取消收藏')
      render()
      if ($('#modal').open) detailUpdate(d.fav)
      return
    }
    if (d.mini) {
      const p = products.find((p) => p.id === d.mini)
      if (p) mini(p.name)
      return
    }
    if (d.copy) {
      copyText(d.copy)
      return
    }
    if (d.service) {
      service(d.service)
      return
    }
    if (d.palette) {
      palette = d.palette
      render()
      return
    }
    if (d.try) {
      let p = products.find((p) => p.id === d.try)
      state.art = p.kind === 'art' ? p.id : p.art
      state.source = 'platform'
      if (p.id === 'f1') Object.assign(state, { finish: 'walnut', size: '10' })
      if (p.id === 'f2') Object.assign(state, { finish: 'oak', size: '15' })
      if (p.id === 'f3') Object.assign(state, { finish: 'silver', size: '13' })
      go('frame')
      return
    }
    if (d.config) {
      state[d.config] = d.value
      render()
      return
    }
    if (d.filter) {
      galleryFilter = d.filter
      render()
      return
    }
    if (d.shopcat) {
      shopCat = d.shopcat
      render()
      return
    }
    if (d.load !== undefined) {
      Object.assign(state, { room: 'living', capacity: '16', pack: '50', theme: '自由混搭' }, saved[Number(d.load)], {
        upload: null,
      })
      go('frame')
      return
    }
    if (d.removeconfig !== undefined) {
      if (prefix) {
        await mutate('me/configs/' + saved[Number(d.removeconfig)].id, 'DELETE')
        return
      }
      saved.splice(Number(d.removeconfig), 1)
      store('pix-config', saved)
      render()
      return
    }
    if (d.uploadindex !== undefined) {
      state.upload = uploads[Number(d.uploadindex)]
      state.source = 'personal'
      go('frame')
      return
    }
    if (d.removeupload !== undefined) {
      uploads.splice(Number(d.removeupload), 1)
      render()
      return
    }

    if (d.action === 'help') help()
    if (d.action === 'reserve') {
      reserve()
      return
    }
    if (d.action === 'artistdashboard') {
      open(artistDashboard())
      return
    }
    if (d.action === 'artistprep') {
      open(artistPrep())
      return
    }
    if (d.action === 'member') {
      mini('B套餐 · 艺术家年度会员 ¥899／首年（筹备中）')
      return
    }
    if (d.action === 'brush') {
      mini('数字笔刷试用 ¥9.9 / 单一组合 ¥19.9 / 打包组合 ¥39.9（筹备中）')
      return
    }
    if (d.action === 'clearintent') {
      if (prefix) {
        await mutate('intents/' + intent.id, 'DELETE')
        return
      }
      store('pix-intent', null)
      render()
      notify('已移除本机意向')
      return
    }
    if (d.action === 'artist') open(artistSection())
    if (d.action === 'saveconfig') {
      if (state.source === 'personal') {
        notify('个人照片搭配暂不持久保存，可在本次会话预览')
        return
      }
      if (prefix) {
        if (await mutate('me/configs', 'POST', saveState())) notify('搭配已同步到私人画廊')
        return
      }
      saved.push(saveState())
      store('pix-config', saved)
      notify('搭配已保存至私人画廊')
    }
    if (d.action === 'miniconfig')
      mini(
        '专属相框 · ' +
          finishes.find((f) => f[0] === state.finish)[1] +
          ' ' +
          sizeLabel(state.size) +
          ' 英寸 · ' +
          (state.source === 'personal' ? '个人照片' : arts.find((a) => a.id === state.art).name),
      )
    if (d.action === 'mini') mini()
    if (d.action === 'tech')
      open(
        '<span class="eyebrow">Candy 凯蒂 · TECH SUPPORT</span><h2>电子相框操作说明</h2><p>在体验馆选择尺寸、边框、横竖方向及展示内容，即可免费预览。自有照片只在浏览器会话中显示。真实电子相框同步、安装与型号操作手册需待设备采购及接口确认。</p><button class="dark" data-page="frame">打开相框体验馆</button>',
      )
    if (d.action === 'sendbrief') {
      if (!prefix) {
        alert('请先登录再提交')
        return
      }
      const notes = $('#briefNotes').value.trim()
      if (!notes) {
        $('#briefNotes').focus()
        return
      }
      b.disabled = true
      try {
        const r = await api('briefs', 'POST', {
          subject: $('#briefKind').value,
          notes: [$('#briefArea').value.trim(), notes].filter(Boolean).join(' · '),
          contact: '',
        })
        open('<h2>需求已提交</h2><p>受理编号 ' + r.id + '</p><a href="/center">查看服务记录 →</a>')
      } catch (err) {
        b.disabled = false
        alert(err.message)
      }
      return
    }
    if (d.action === 'copybrief') {
      const kind = $('#briefKind').value,
        area = $('#briefArea').value.trim(),
        notes = $('#briefNotes').value.trim()
      copyText('PIXRORO 万象艺境项目需求\n服务类型：' + kind + '\n空间及项目：' + area + '\n需求：' + notes)
      return
    }
  }
  function detailUpdate(id) {
    close()
    detail(id)
  }
  function input(e) {
    if (e.target.id === 'search') {
      query = e.target.value
      render()
    }
  }
  function change(e) {
    if (['upload', 'myUpload'].includes(e.target.id)) {
      const files = [...e.target.files]
      if (!files.length) return
      let action = e.target.id
      const valid = files.filter((f) => f.type.startsWith('image/') && f.size <= 15 * 1024 * 1024)
      if (valid.length !== files.length) notify('仅支持 15MB 以内图片')
      Promise.all(
        valid.map(
          (f) =>
            new Promise((resolve) => {
              const r = new FileReader()
              r.onload = () => resolve(r.result)
              r.onerror = () => resolve(null)
              r.readAsDataURL(f)
            }),
        ),
      ).then((imgs) => {
        imgs = imgs.filter(Boolean)
        if (!imgs.length) return
        uploads.push(...imgs)
        if (action === 'upload') {
          state.upload = imgs[0]
          state.source = 'personal'
        }
        render()
        notify('照片已加入本次会话预览')
      })
    }
  }
  const views = { home, hall, frame, gallery, studio, living, atelier, my, shop }
  return {
    click,
    input,
    change,
    close,
    hydrate(uid) {
      const next = uid ? 'account:' + uid + ':' : ''
      if (ready && next === prefix) {
        sync().catch((e) => notify(e.message))
        return
      }
      if (ready && typeof window !== 'undefined') {
        window.location.reload()
        return
      }
      prefix = next
      ready = true
      api('products')
        .then((r) => {
          products = r.items.filter((p) => p.id !== 'annual' && !p.id.startsWith('pub-'))
          render()
        })
        .catch(() => notify('目录暂时离线，显示本地样例'))
      if (uid) {
        sync().catch((e) => notify(e.message))
        return
      }
      favorites = load('pix-favs', [])
      saved = load('pix-config', [])
      render()
    },
    view(id) {
      return views[id]()
    },
  }
}
