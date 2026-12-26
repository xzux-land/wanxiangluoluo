# 万象洛洛 · 交付与运行

## 本地体验

使用 Node 22.22，运行 npm ci、npm test、npm run preview。访问 http://127.0.0.1:3217/center?login=1。模拟身份按浏览器隔离，清除 Cookie 或到期会创建新测试身份。体验库为 .data/review.sqlite。正式环境没有模拟入口。

## 单机部署

1. 将 .env.example 复制为 .env.local，填入 HTTPS 站点源地址，不带尾斜杠。配置两套微信应用信息。微信暂缺时官网允许游客浏览，生产私有接口保持关闭。禁止把预览数据库用作生产库。
2. AUTH_DB 指向本机持久化目录的 SQLite 文件，PRIVATE_FILES 指向非公开交付目录。以单独系统用户运行，目录权限 0700。安装 Node 22.22 及锁定依赖。用 npm run build 和 npm start -- -H 127.0.0.1 -p 3100 启动。将整个 /api/ 和页面一起反向代理，禁用接口缓存，上传限制至少 15 MB。仅在可信反向代理强制覆盖 X-Real-IP 时启用 TRUST_PROXY=1，默认整站每分钟 300 次授权请求。
3. 首次真实登录后，从账号设置复制完整 uid，填入 ADMIN_UIDS，多个用英文逗号分隔，重启。模拟账号不具备运营权限。运营工作台可处理咨询、驻馆申请、作品审核和结算，库存管理可编辑价格与数量。处理结算仅登记已完成的线下对账，不发起转账。
4. 定时运行 npm run ops -- cleanup 清理超时会话、短期凭据和预占库存。每天以新文件名执行 npm run ops -- backup /安全备份目录/store-日期.sqlite，另备份 PRIVATE_FILES。恢复时停止服务，将验证过的备份复制到新的数据库路径，修改 AUTH_DB，再启动核对。多实例需先改用共享持久化服务。
5. 作品的作者、公开名、授权范围和商品价格需由运营方核实。系统保留投稿图片副本和 SHA-256 摘要，不能替代外部存证证书。原图只在本机预览，主动上传的私人照片会转为 WebP，移除后独立投稿副本需另行撤回。备份保留周期和机构隐私政策由运营方确定。

## 运营命令

- npm run ops -- stock 查看库存。npm run ops -- publish f1 49900 10 以分为单位设置价格与可售数。可在末尾追加已审核艺术家的 uid 和分润基点，10000 表示 100%。不配置则无自动分润。示例数字不代表合同。npm run ops -- pause f1 暂停销售。
- 素材交付文件为 PRIVATE_FILES 目录内的 s1.zip 至 s4.zip。必须由权利方提供。公开预览图与交付包分离。未放置文件不能上架对应素材。
- npm run ops -- device FRAME_001 为未绑定设备签发密钥及十分钟配对码。重复执行会轮换未绑定设备的旧密钥。用户在电子相框页仅输入配对码。设备用 X-Device-Token 请求 GET /api/devices/sync 读取 version、bound、playlist，成功应用后 POST 同路径提交 version，版本过期重新拉取。解绑后返回空列表。此为自有协议，具体供应商需适配并真机验证。
- 订单预留库存 15 分钟。只有小程序会话可以下单。外部交易事件必须先由可信渠道核验，不能信任客户端支付结果。内部对账命令格式为 CONFIRM_RECONCILIATION=yes npm run ops -- reconcile 订单ID 外部事件ID paid或refunded 金额分。只支持全额处理，重复同一事件不重复发放权益。该命令不发起支付、退款或转账。微信验签回调未开放，过期或异常订单保留人工核对。

## API 约定

- 写请求使用 JSON，网页携带同源 Origin 和登录 Cookie，小程序使用 Authorization Bearer。POST 业务写入携带 Idempotency-Key（8 至 128 个英文数字、下划线或短横线），相同请求 24 小时内重试复用该值。短期凭据接口不缓存。业务数据从会话确定归属。
- GET /api/me/gallery 返回 favorites、configs、intent。GET /api/me/center 汇总工单、权益、照片、设备、订单与申请。GET /api/frame-options 给出搭配枚举。POST /api/me/imports 传 favorites 商品 ID 数组与 configs 完整搭配数组。每次最多 500 条。
- GET /api/products 和 /api/works 支持 q、cat、type、cursor、limit，返回 items、total、next。驻馆作品筛选使用 exhibition=resident。POST /api/artist/works 传 photo、subject、notes、type 和 consent=true。DELETE /api/artist/works/{id} 撤回。GET /api/admin/queue 查看队列，PATCH /api/admin/queue/{id} 提交 kind、status、reply。
- POST /api/uploads 使用原始图片字节，支持 JPG、PNG 和 WebP。GET 或 DELETE /api/uploads/{id} 仅限本人。POST /api/downloads 传 sku，取回 key，60 秒内凭同一账号 GET /api/downloads/{key} 下载一次。
- POST /api/briefs、/api/support、/api/artist-applications 传 subject、notes 和可选 contact。POST /api/devices/bind 传 code，PUT /api/devices/{id}/playlist 传 works 数组。
- POST /api/mini/handoffs 传 sku 和可选 config，返回 5 分钟有效的 key。小程序登录同一账号后 POST /api/mini/resolve 传 key。POST /api/orders 传 sku、price（分）。未启用或价格变化时拒绝。小程序码和支付接口待微信接入。
- 账号补绑由网站 POST /api/account/link-tickets 生成 key，小程序明确确认后 POST /api/account/link-confirmations 提交 key。仅无业务数据、无身份冲突的小程序账号可补绑，成功后需重新登录。冲突须人工核验。DELETE /api/me 传 confirm 为“注销账号”，涉及交易或合作时转人工。
