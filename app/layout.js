import './globals.css'
import './scenes.css'
import Storefront from '../components/Storefront'
export const metadata = {
 title:{default:'PIXRORO 万象洛洛 | 艺术生活概念店',template:'%s · PIXRORO 万象洛洛'},
 description:'一座不打烊的展览馆。让艺术，住进每一天。'
}
export default function Layout({children}){
 return <html lang="zh-Hans"><body><Storefront>{children}</Storefront></body></html>
}
