# 万象洛洛 · 官网与微信小程序开发表

基于 main 的 6601960。以下 23 项区分已交付功能和需要外部条件的部分。运行命令、字段与权限见同目录 operations.md。

| 优先级 | 模块 | 接口或工作项 | 开发内容与验收条件 | 进度 |
| --- | --- | --- | --- | --- |
| P0 | 微信配置 | 网站应用和小程序 | 同一开放平台账号绑定两端，核对回调域名、HTTPS、合法请求域名和两套密钥。在预发布环境用同一微信扫码并登录小程序 | 待微信配置 |
| P0 | 网站登录 | POST /api/auth/start?from=/my | 校验来源，白名单内返回原页面。跳转微信二维码页，state 有效 5 分钟 | 待微信联调 |
| P0 | 登录注册 | GET /api/auth/callback | code、state 换取身份。首次创建用户，再次复用。取消、超时、重放均不能创建会话 | 待微信联调 |
| P0 | 小程序登录 | POST /api/auth/mini | 小程序调用 wx.login，将 code 放在 JSON 请求体。后端返回 uid、token、expiresIn、created。小程序端需接入并在过期后重新登录 | 待微信客户端 |
| P0 | 会话 | GET /api/auth/session | 官网自动带 Cookie，小程序用 Authorization Bearer token。响应 uid 为空表示未登录。会话有效 7 天 | 已验证 |
| P0 | 退出 | POST /api/auth/logout | 撤销本端当前会话，另一端继续可用。退出后再调用 session 应得到空 uid | 已验证 |
| P0 | 身份归一 | users、identities、unions | 同平台 UnionID 一致时返回同一 uid，缺失时按 AppID 与 OpenID 识别。冲突回滚，禁止通过昵称合并 | 已验证 |
| P0 | 补绑与冲突 | POST /api/account/link-tickets、POST /api/account/link-confirmations | UnionID 缺失时由已登录官网生成一次性短期凭据，小程序授权确认。双方身份冲突需人工审核，保留迁移记录，订单与权益单独核验 | 已实现，待微信联调 |
| P0 | 部署与运维 | 数据库、反向代理、日志 | 单机挂持久卷，扩容前迁移共享数据库。限制登录频次，清理过期会话，脱敏 code、密钥和令牌，验证备份恢复与故障告警 | 单机已实现，待部署 |
| P0 | 账号管理 | DELETE /api/me、隐私说明 | 上线前确认授权说明、数据留存周期、撤销授权与注销流程。注销后撤销两端会话 | 已实现 |
| P1 | 展区与作品 | GET /api/exhibitions、GET /api/works、GET /api/works/{id} | 替换 hall、gallery 静态作品，按展区、类型、游标查询，统一作品 ID、作者、缩略图、可见状态 | 已实现 |
| P1 | 商品与选物 | GET /api/products、GET /api/products/{id} | 替换 shop、living 的搜索、分类及详情。统一 SKU、规格、库存、分为单位的价格与上下架状态 | 已实现 |
| P1 | 私人画廊 | GET /api/me/favorites、PUT 或 DELETE /api/me/favorites/{id} | 替换 pix-favs。重复收藏幂等，官网收藏后小程序刷新可见，取消后反向同步 | 已实现 |
| P1 | 相框选配 | GET /api/frame-options、GET 或 POST /api/me/configs、DELETE /api/me/configs/{id} | 替换 pix-config，保存边框、尺寸、方向、容量、主题、作品和套装。服务端校验组合与版本 | 已实现 |
| P1 | 游客迁移 | POST /api/me/imports | 登录后征得用户确认再导入本机收藏和方案。按请求 ID 去重，导入失败仍保留本地副本，不自动上传照片 | 已实现 |
| P1 | 预售意向 | POST /api/intents、GET /api/me/intents、DELETE /api/me/intents/{id} | 替换 pix-intent。记录方案快照，后端生成编号并重算价格，意向不能视为已支付订单 | 已实现 |
| P1 | 跨端导购 | POST /api/mini/handoffs | 官网提交商品或方案 ID，返回小程序码及过期时间。小程序用短期 scene 取回上下文，核验私有方案归属，失效可刷新 | 凭据已实现，待微信码 |
| P1 | 小程序交易 | POST /api/orders、微信通知（未开放）、GET /api/me/orders | 仅小程序发起购买，服务端核价、验签、幂等更新支付和退款状态。官网只查询本人订单 | 订单已实现，待微信支付 |
| P1 | 会员与笔刷 | GET /api/me/entitlements、POST /api/downloads | 购买后发放展览会员或笔刷权限，按有效期和退款状态授权下载，下载地址短时有效 | 已实现，待授权资源包 |
| P2 | 私人照片 | POST /api/uploads、DELETE /api/uploads/{id} | 画廊默认本机预览。账号中心可主动上传、读取与删除，限制图片类型、像素和数量 | 已实现 |
| P2 | 电子相框 | POST /api/devices/bind、PUT /api/devices/{id}/playlist | 对接供应商，绑定设备并下发授权作品，记录同步结果与解绑，离线可重试 | 自有协议已实现，待真机 |
| P2 | 万象艺境与客服 | POST /api/briefs、POST /api/support | 替换复制需求和演示客服，记录服务类型、面积、需求与联系方式，返回受理编号 | 已实现 |
| P2 | 驻馆艺术家 | POST /api/artist-applications、GET /api/artist/settlements | 申请、作品审核、存证与对账分角色授权。分润规则确认后按版本结算，艺术家仅查本人记录 | 已实现，待合同与外部存证 |

## 联调约定

- 业务数据统一关联内部 uid。客户端传来的 uid、OpenID、UnionID 和报价不能作为授权或结算依据。私有接口从服务端会话取用户，按资源归属检查读写权限。
- 官网与小程序共享业务库，各自保留会话。两端先测试不同 OpenID、相同 UnionID，再测试缺失、冲突、跨账号访问、过期和重复请求。没有共同标识时暂不互通，已产生的两份数据需通过补绑流程处理。
- 账号数据已存入 SQLite，游客历史单独保留。真实互通验收以官网添加收藏、小程序查看并删除、官网刷新消失为准。
- 未登录的 session 查询返回 200 和空 uid。后续私有接口建议未登录返回 401，无权访问返回 403，冲突返回 409，限流返回 429。写入类接口支持请求去重。
- 上线前用两套真实应用凭据验证授权取消、回调域名、账号一致性和交易闭环。当前项目未包含小程序客户端、真实支付或线上运维配置。
