export const arts = [
  { id: 'a1', name: '花间微光', type: '植物插画', pos: '0% 0%' },
  { id: 'a2', name: '远山清晨', type: '风景摄影', pos: '100% 0%' },
  { id: 'a3', name: '陶色构成', type: '抽象艺术', pos: '0% 100%' },
  { id: 'a4', name: '鹤影水岸', type: '东方水墨', pos: '100% 100%' },
]
export const products = [
  ...arts.map((a) => ({ ...a, cat: '艺术', kind: 'art', desc: a.type + ' · 示例作品' })),
  {
    id: 'f1',
    name: 'Frame 10 · 胡桃木',
    cat: '相框',
    kind: 'frame',
    art: 'a1',
    color: '#79533a',
    desc: '10 英寸 · 桌面摆放（示例规格）',
  },
  {
    id: 'f2',
    name: 'Frame 15 · 浅橡木',
    cat: '相框',
    kind: 'frame',
    art: 'a2',
    color: '#c5a17c',
    desc: '15 英寸 · 横竖方向（示例规格）',
  },
  {
    id: 'f3',
    name: 'Frame 13 · 银灰',
    cat: '相框',
    kind: 'frame',
    art: 'a3',
    color: '#929598',
    desc: '13 英寸 · 简约金属风格（示例）',
  },
  {
    id: 's1',
    name: '古典衣纹线稿',
    cat: '素材',
    kind: 'sketch',
    src: '/assets/sketch10.webp',
    desc: '服饰设计参考 · 附件示例',
  },
  {
    id: 's2',
    name: '动物动态线稿',
    cat: '素材',
    kind: 'sketch',
    src: '/assets/sketch11.webp',
    desc: '动物造型临摹 · 附件示例',
  },
  {
    id: 's3',
    name: '发型与饰品线稿',
    cat: '素材',
    kind: 'sketch',
    src: '/assets/sketch12.webp',
    desc: '角色创作参考 · 附件示例',
  },
  { id: 's4', name: '自然水彩笔刷', cat: '素材', kind: 'brush', desc: '水彩笔触套装 · 概念样品' },
  {
    id: 'l1',
    name: '花间微光 · 艺术手机壳',
    cat: '周边',
    kind: 'phone',
    art: 'a1',
    desc: '艺术印花 · 概念样品',
  },
  {
    id: 'l2',
    name: '陶色构成 · 装饰版画',
    cat: '周边',
    kind: 'print',
    art: 'a3',
    desc: '艺术微喷 · 概念样品',
  },
  {
    id: 'l3',
    name: '远山清晨 · 艺术版画',
    cat: '周边',
    kind: 'print',
    art: 'a2',
    desc: '收藏级画面呈现 · 概念样品',
  },
  {
    id: 'l4',
    name: '鹤影水岸 · 艺术手机壳',
    cat: '周边',
    kind: 'phone',
    art: 'a4',
    desc: '原创艺术设计 · 概念样品',
  },
]
export const finishes = [
  ['walnut', '胡桃木', '#79533a'],
  ['oak', '浅橡木', '#c5a17c'],
  ['ivory', '暖白', '#eee6d6'],
  ['silver', '银灰', '#929598'],
  ['black', '经典黑', '#343330'],
]
export const packPrices = { 25: 69, 50: 88, 100: 158, 200: 288 }

export const exhibition = { id: 'nature', title: '自然、色彩与生活', works: arts.map((a) => a.id) }
export const scenes = [
  { id: 'living', name: '客厅', position: '0% 0%' },
  { id: 'studio', name: '工作室', position: '100% 0%' },
  { id: 'bedroom', name: '卧室', position: '0% 100%' },
  { id: 'dining', name: '餐厅', position: '100% 100%' },
]
export const sceneName = id => scenes.find(scene => scene.id === id)?.name || ''
export const options = {
  finish: finishes.map((f) => f[0]),
  art: arts.map((a) => a.id),
  size: ['10', '13', '15'],
  orient: ['landscape', 'portrait'],
  room: scenes.map(scene => scene.id),
  capacity: ['16', '32'],
  pack: Object.keys(packPrices),
  theme: ['自由混搭', '东方美学', '西方经典', '摄影', '插画'],
  source: ['platform', 'artist', 'personal'],
}
export const membership = { id: 'annual', name: '艺术家年度会员', cat: '会员', kind: 'membership' }
