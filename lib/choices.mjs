import { arts } from './catalog.mjs'
export const choices = {
  gallery: { type: [...new Set(arts.map((x) => x.type))] },
  studio: {
    type: ['水彩笔刷', '素描笔刷', '线稿笔刷', '油画笔刷', '水墨笔刷', '纹理笔刷', '图案笔刷', '综合笔刷'],
    edition: ['试用', '单一组合', '打包组合'],
    software: [
      'Photoshop',
      'Procreate',
      'Clip Studio Paint',
      'Illustrator',
      'Krita',
      'GIMP',
      'Affinity Designer',
      '其他软件',
    ],
  },
}
export const limits = { gallery: 20, studio: 10 }
export const labels = { type: '笔刷分类', edition: '套餐类型', software: '适用软件' }
export function guess(file) {
  const ext = file.name.split('.').pop().toLowerCase()
  return (
    {
      abr: 'Photoshop',
      tpl: 'Photoshop',
      brush: 'Procreate',
      brushset: 'Procreate',
      sut: 'Clip Studio Paint',
      gbr: 'GIMP',
      gih: 'GIMP',
      kpp: 'Krita',
    }[ext] || ''
  )
}
export const stem = (file) => file.name.replace(/\.[^.]+$/, '').trim()
export function pair(files, images) {
  const map = new Map()
  for (const image of images) {
    const k = stem(image).toLowerCase()
    if (map.has(k)) throw Error('存在同名封面，请修改后重新选择')
    map.set(k, image)
  }
  return files.map((f) => map.get(stem(f).toLowerCase()))
}
