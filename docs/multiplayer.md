# 多人游戏服务

## 启动和部署

| 命令                           | 游戏范围         | 监听方式                  |
| ------------------------------ | ---------------- | ------------------------- |
| `pnpm dev`                     | 开发大厅中的游戏 | Vite 本机端口             |
| `pnpm dev:game <id>`           | 指定游戏         | Vite 本机端口             |
| `pnpm build` 后 `pnpm preview` | 已构建的发布清单 | 127.0.0.1，默认 4173      |
| `pnpm lan`                     | 重新构建发布清单 | 一张局域网网卡，默认 3030 |

局域网服务从 `dist/` 提供网页，通过同一个端口的 `/socket.io/` 处理联机。请使用项目根目录启动，并保留服务端源码、依赖和构建文件。只部署静态文件时可以使用不依赖服务端的玩法。

默认从 IPv4 私网地址中优先选择普通网卡。选错网卡时，在 PowerShell 中指定实际地址并重新启动。

```powershell
$env:GAMES_HOST = '192.168.1.20'
$env:PORT = '3030'
pnpm lan
```

玩家需要能访问同一台主机的端口。请确认网络允许设备互访，遵守所在组织的网络和防火墙策略。该服务为可信局域网设计，使用 HTTP，无账号系统，房间号用于定位房间。不要暴露到公网。房间、对局和席位都在内存中，重启即清空。

## 公网服务

使用[公网部署说明](deployment.md)中的 Compose 配置。服务端在容器内以 `--public` 启动，Caddy 负责 HTTPS、站点登录和请求转发。只有此模式启用公网限流与空闲回收，原有开发、预览和局域网命令兼容。

创建房间时，服务端返回 `prompt: 'create'`，由公共客户端收集可选口令，留空时传空字符串。加入有口令的房间会收到 `prompt: 'join'`。客户端仅在本次入房请求中传递 `passphrase`。原席恢复仍使用标签页的重连凭据。各游戏继续使用原有的 `roomClient`，无需各自实现弹窗。

## 给下一款游戏接入联机

1. 创建常规游戏。在 `games/<id>/server/index.ts` 默认导出符合 `GameRules` 的对象。可以参考 [工位保卫战入口](../games/office-battle/server/index.ts)。服务启动时自动发现对应游戏模块。修改服务端代码后重启开发服务。
2. 声明最少和最多玩家数、头像数量及设置选项数量。头像和设置均使用从 0 开始的整数索引。用 `create(players, settings)` 为每个房间创建独立的 `Match`。
3. 实现 `input(id, data)`、`step(ms)`、`remove(id)` 和 `finished()`。服务每 40 毫秒推进一次对局并广播公开状态。服务端验证输入及回合，通过修改 `match.state` 中的字段更新画面。未公开的操作、底牌等保留在实例私有字段中。
4. 浏览器通过 `@shared/multiplayer/client` 的 `roomClient<State>` 注册 room、status、error、closed 回调。`enter({profile})` 创建房间，传入 code 加入房间。加载时调用 `resume(inviteCode)`，主动退出时调用 `leave()`，卸载时调用 `dispose()`。客户端不依赖大厅。
5. 在 `games/<id>/tests/` 编写 `*.test.ts`，验证游戏规则。使用两个标签页测试创建、准备、开局、重连和结算。运行 `pnpm check`。

## 命令与生命周期

需要向不同玩家发送不同内容时，可以像[你画我猜](../games/draw-guess/server/index.ts)一样实现可选的 `viewFor(id, previous)`。服务端只向该座位发送返回的 `state`，并为它记录 `revision`。新局、首次连接和重连时 `previous` 为空，必须发送完整快照。不要把答案、未公开的备选词或其他座位的私有信息放在公共状态里。

- 房间从 waiting 进入 playing，结束时进入 finished。仅 waiting 允许新玩家加入。每个连接最多加入一个房间。
- 玩家使用 ready 设置准备状态。房主通过 settings 选择玩法，其他玩家在线且已准备后用 start 开局。对局时 input 只传客户端意图，pause 由房主统一控制。结束后房主发送 reset 回到准备室，所有人重新准备。
- 每个标签页通过 sessionStorage 保留自己的席位凭据。分享链接只携带房间号。掉线保留席位 30 秒，离线房主立即转交权限。超时或主动退出会移除席位，空房自动销毁。
- 公共接口在 [protocol.ts](../shared/multiplayer/protocol.ts)，房间行为在 [rooms.ts](../server/rooms.ts)。

## 房间聊天与昵称

`DuelRoom.vue` 已包含 `RoomTools.vue`。自定义房间界面将 room、me 和 client 传给 RoomTools，并监听 renamed 保存本游戏昵称。房间通过独立的 chat 事件传送消息和改名公告，重连的 history 只补发入座后最近 40 条记录。消息仅存在房间内存中，不含在对局快照里。每席每 5 秒最多发送 6 条，每条最多 160 个字符。

准备室允许改名。比赛要支持中途改名时，需实现 Match.rename 更新游戏内的名字。昵称在房间里唯一，最多 12 个字符，每席每 30 秒最多改名 3 次。结算后回准备室再改。可用 Match.chatLock 指明当前禁言原因，服务端同时校验。你画我猜对局期间使用猜词区，雾月疑云夜间禁言，这两款对局中也会锁定昵称。
