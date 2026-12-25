# PIXRORO 万象洛洛 V8 · Next.js 版

解压后进入包含 package.json 的目录。推荐 Node.js 22，使用 npm 安装依赖。

```sh
npm install
npm test
npm run dev
```

浏览器打开 http://localhost:3000/ 。生产构建先停止开发服务器，再执行以下命令。

```sh
npm run build
npm run start -- -H 127.0.0.1 -p 3100
```

这是独立项目。请在新目录验证后再切换服务，避免覆盖旧版或占用已运行的 3100 端口。原测试环境的 Nginx /api 转发继续由服务器配置管理。

## 开发说明

- app/page.js 是首页，含六个 JSX 组件。app/layout.js 加载全站样式与共享界面。
- /hall 展厅、/frame 电子相框、/gallery 画廊、/living 生活选物、/atelier 万象艺境、/studio 洛洛有艺、/my 私人画廊、/shop 快速浏览各有独立 page.js。
- components/Storefront.js 提供 React 顶栏、页脚、对话框、路由与共享状态。lib/store.mjs 保留 V8 展区模板和交互逻辑，动态模板用 html-react-parser 转成 React 节点。未逐个改写为 JSX。
- public/assets 存放 12 张原始素材。修改动态内容请从 lib/store.mjs 开始。修改主题请编辑 app/globals.css。
- /market 临时跳转至 /shop，/v8/index.html 临时跳转至首页。新项目无需旧站的 public/v8 目录。
- 收藏和方案保存在浏览器当前站点。上传预览仅在本次会话中可用。原版演示的支付、登录、客服及设备同步未接入后台。
- 保留原部署目录和备份。此压缩包不含旧版项目、node_modules、.next 或服务器凭据。
