import { scenes } from '../lib/catalog.mjs'

function Spaces() {
  return (
    <section className="section">
      <div className="section-heading">
        <div><span className="eyebrow">FRAME STUDIO</span><h2>选一个空间，试摆电子相框</h2></div>
        <p>在四种光线和家居环境里，看看同一幅画的效果。</p>
      </div>
      <div className="space-grid">
        {scenes.map(({id, name, position}) => (
          <button key={id} data-scene={id} className="space-link">
            <span className="interior" style={{backgroundPosition: position}} />
            <strong>{name}<span aria-hidden="true">↗</span></strong>
          </button>
        ))}
      </div>
    </section>
  )
}

function Entrance(){
 return (
<section className="hero entrance-hero" aria-label="PIXRORO 店铺入口">
<div className="hero-image">
</div>
<button className="hotspot" data-page="frame" style={{"left":"15%","top":"57%"}} aria-label="相框体验馆">
<span className="pulse">+</span>
<span className="point-label">相框体验馆<small>FRAME STUDIO</small>
</span>
</button>
<button className="hotspot" data-page="gallery" style={{"left":"31%","top":"43%"}} aria-label="艺术家画廊">
<span className="pulse">+</span>
<span className="point-label">艺术家画廊<small>ARTIST GALLERY</small>
</span>
</button>
<button className="hotspot" data-page="studio" style={{"left":"85%","top":"38%"}} aria-label="洛洛有艺">
<span className="pulse">+</span>
<span className="point-label">洛洛有艺<small>CREATOR STUDIO</small>
</span>
</button>
<button className="hotspot" data-page="atelier" style={{"left":"67%","top":"40%"}} aria-label="万象艺境">
<span className="pulse">+</span>
<span className="point-label">万象艺境<small>ART ATELIER</small>
</span>
</button>
<button className="hotspot" data-page="living" style={{"left":"84%","top":"68%"}} aria-label="生活选物">
<span className="pulse">+</span>
<span className="point-label">生活选物<small>ART LIFESTYLE</small>
</span>
</button>
<button className="hotspot" data-action="help" style={{"left":"51%","top":"80%"}} aria-label="洛洛接待台">
<span className="pulse">+</span>
<span className="point-label">洛洛接待台<small>CONCIERGE</small>
</span>
</button>
</section>

 )
}

function Welcome(){
 return (
<section className="entrance-message">
<div className="entrance-text">
<span className="eyebrow">ART IN YOUR EVERYDAY LIFE</span>
<h1>一座不打烊的展览馆</h1>
<p>让艺术，住进每一天。让美学，变成小日常。</p>
</div>
<div className="entrance-actions">
<button className="primary" data-page="hall">进入环形展厅</button>
<button className="entrance-browse" data-page="shop">快速浏览</button>
<span>点击店景中的热点，探索不同展区</span>
</div>
</section>

 )
}

function MobileNav(){
 return (
<nav className="mobile-points entrance-nav" aria-label="展区快捷导览">
<button data-page="hall">中央展厅</button>
<button data-page="frame">电子相框</button>
<button data-page="gallery">艺术画廊</button>
<button data-page="living">艺术选物</button>
<button data-page="atelier">万象艺境</button>
<button data-page="studio">洛洛有艺</button>
</nav>

 )
}

function Rooms(){
 return (
<section className="section entrance-rooms">
<div className="section-heading">
<div>
<span className="eyebrow">EXPLORE THE STORE</span>
<h2>发现你的艺术空间</h2>
</div>
<p>从收藏一幅作品到创作自己的作品，让每一次选择成为生活的一部分。</p>
</div>
<div className="room-grid">
<button className="room" data-page="hall">
<div className="scene-img " style={{"backgroundPosition":"0% 0%"}}>
</div>
<div className="room-body">
<span className="eyebrow">THE ART HALL</span>
<h3>中央艺术展厅</h3>
<p>环形展墙，探索本期艺术主题。</p>
</div>
</button>
<button className="room" data-page="frame">
<div className="scene-img " style={{"backgroundPosition":"100% 0%"}}>
</div>
<div className="room-body">
<span className="eyebrow">FRAME STUDIO</span>
<h3>电子相框体验馆</h3>
<p>自由搭配边框、画面与居家场景。</p>
</div>
</button>
<button className="room" data-page="gallery">
<div className="scene-img " style={{"backgroundPosition":"0% 50%"}}>
</div>
<div className="room-body">
<span className="eyebrow">ARTIST GALLERY</span>
<h3>签约艺术家画廊</h3>
<p>欣赏插画、摄影与数字艺术。</p>
</div>
</button>
<button className="room" data-page="studio">
<div className="scene-img " style={{"backgroundPosition":"100% 50%"}}>
</div>
<div className="room-body">
<span className="eyebrow">CREATOR STUDIO</span>
<h3>洛洛有艺</h3>
<p>笔刷、素材与智能创作工具。</p>
</div>
</button>
<button className="room" data-page="atelier">
<div className="scene-img atelier-scene" style={{"backgroundPosition":"50% 50%"}}>
</div>
<div className="room-body">
<span className="eyebrow">ART ATELIER</span>
<h3>万象艺境</h3>
<p>高端艺术定制、私人空间与企业艺术服务。</p>
</div>
</button>
<button className="room" data-page="living">
<div className="scene-img " style={{"backgroundPosition":"0% 100%"}}>
</div>
<div className="room-body">
<span className="eyebrow">ART LIFESTYLE</span>
<h3>艺术生活选物店</h3>
<p>发现从画作延伸至生活的设计。</p>
</div>
</button>
<button className="room" data-page="my">
<div className="scene-img " style={{"backgroundPosition":"100% 100%"}}>
</div>
<div className="room-body">
<span className="eyebrow">MY GALLERY</span>
<h3>我的私人画廊</h3>
<p>收藏作品、管理搭配与个人照片。</p>
</div>
</button>
</div>
</section>

 )
}

function Highlights(){
 return (
<section className="section v2-home">
<div className="section-heading">
<div>
<span className="eyebrow">PERSONAL EXHIBITION</span>
<h2>把喜欢的展览带回家</h2>
</div>
<p>免费欣赏与收藏，按自己的审美决定未来的专属展览。</p>
</div>
<div className="v2-grid">
<article className="v2-card">
<div className="scene-img" style={{"backgroundPosition":"100% 0%"}}>
</div>
<div className="v2-body">
<span className="eyebrow">A · 自主选配</span>
<h3>我的私人展览馆</h3>
<p>相框 ¥499 起，搭配 25–200 张素材包，合计 ¥568 起。预售筹备中。</p>
<button className="primary" data-page="frame">开始选配体验</button>
</div>
</article>
<article className="v2-card">
<div className="scene-img" style={{"backgroundPosition":"0% 50%"}}>
</div>
<div className="v2-body">
<span className="eyebrow">B · 驻馆艺术家</span>
<h3>艺术家年度展览馆</h3>
<p>首年 ¥899，赠 10.1 吋相框。每月更新 10 张，全年可浏览超过 100 张作品。筹备中。</p>
<button className="outline" data-page="gallery">了解驻馆计划</button>
</div>
</article>
</div>
</section>

 )
}

function Concierge(){
 return (
<section className="concierge">
<img src="/assets/team-uniform.png" alt="穿品牌工作背心的服务团队：银灰凯蒂、戴画家帽的店长洛洛、奶咖皮斯" />
<div>
<span className="eyebrow">PIXRORO CONCIERGE</span>
<h2>艺术有格调，生活有趣味。</h2>
<div className="role-list">
<div>
<b>Candy 凯蒂</b>
<span>银灰 · 技术顾问</span>
</div>
<div>
<b>RORO 洛洛</b>
<span>焦糖棕 · 门店店长 / 生活艺术顾问</span>
</div>
<div>
<b>PIX 皮斯</b>
<span>奶咖 · 导览与客服</span>
</div>
</div>
<button className="outline" data-action="help">遇见我们的服务团队</button>
</div>
</section>
 )
}

export default function HomePage(){
 return <main id="app">
   <Entrance />
   <Welcome />
   <MobileNav />
   <Rooms />
   <Spaces />
   <Highlights />
   <Concierge />
 </main>
}
