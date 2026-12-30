# 像素游乐场 · Game Hub

一个仓库管理多个浏览器小游戏。游戏大厅基于 Vue 3，支持按名称、标签和分类查找游戏，支持收藏和最近游玩。每个游戏有自己的入口，能独立运行和构建。

## 快速开始

使用 Node.js 22.13+ 的 22.x 版本或 Node.js 24 及以上版本，包管理器使用 pnpm 11。以下命令都在仓库根目录运行。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开终端打印的本地地址。点击 [工位保卫战](games/office-battle/README.md) 进入游戏，可以先选单人练习。在另一个终端创建新游戏后，刷新大厅即可看到卡片。

```sh
pnpm create-game star-catcher --name "接星星" --template canvas
pnpm dev:game star-catcher
```

三个模板都包含可点击计分、重置和存档的最小示例。编辑 `games/star-catcher/src/main.ts` 和 `src/game.ts` 开始替换示例玩法。

| 模板             | 适用场景                                           |
| ---------------- | -------------------------------------------------- |
| `vanilla`        | DOM 和 CSS 实现的棋盘、问答、卡牌                  |
| `canvas`（默认） | Canvas 2D 实现的动作、街机、绘图游戏               |
| `three`          | 用 Three.js 渲染的 3D 游戏，需要浏览器支持 WebGL 2 |

## 好友联机

从游戏内创建房间，分享邀请链接或六位房间号。进入房间后，右下角可以聊天、修改昵称。猜词和身份推理局开局后会锁定昵称。详见[多人游戏服务](docs/multiplayer.md)。

两人就能玩[雾月疑云](games/moon-village/README.md)（最多 6 人，电脑补位）和[符文对决](games/rune-clash/README.md)（最多 4 人，同时暗选），也都支持单人练习。

## 常用命令

| 命令                                                        | 用途                                                          |
| ----------------------------------------------------------- | ------------------------------------------------------------- |
| `pnpm dev`                                                  | 启动大厅，开发时展示所有状态的游戏                            |
| `pnpm lan`                                                  | 构建已发布游戏并在局域网启动大厅和联机服务，默认端口 3030     |
| `pnpm create-game <id> [--name 中文名] [--template canvas]` | 新建游戏，同名目录会拒绝创建                                  |
| `pnpm dev:game <id>`                                        | 仅启动指定游戏                                                |
| `pnpm validate`                                             | 校验所有游戏的目录、元数据和必需文件                          |
| `pnpm check`                                                | 依次执行规范校验、类型检查、ESLint 和脚手架测试               |
| `pnpm format`                                               | 用 Prettier 格式化整个仓库                                    |
| `pnpm build:game <id>`                                      | 单独构建任意状态的游戏到 `dist/games/<id>/`，不会更新大厅清单 |
| `pnpm build`                                                | 重建整个 `dist/`，生成大厅、发布清单和已发布游戏              |
| `pnpm preview`                                              | 在本地预览全量构建产物                                        |

## 目录

| 路径                    | 维护内容                               |
| ----------------------- | -------------------------------------- |
| `index.html`、`portal/` | 大厅入口、Vue 界面和图片               |
| `games/<id>/`           | 单个游戏的源码、资源、元数据和说明     |
| `shared/`               | 可复用的存档工具等公共模块             |
| `server/`               | 共享的联机服务、房间管理和部署入口     |
| `templates/`            | 公共骨架和三套渲染入口                 |
| `scripts/`              | 创建、校验、开发服务、构建及自动化测试 |
| `docs/`                 | 开发与发布约定                         |

## 与同事联机

在一台电脑上运行 `pnpm lan`，保持终端运行。所有玩家在浏览器打开终端显示的同一局域网地址。房主进入选定的游戏创建房间，把邀请链接或六位房间号分享给同事。使用房间号时，请先打开同一款游戏。玩家准备后由房主开始。按 Ctrl+C 停服。

重复运行 `pnpm lan` 会显示已启动的大厅地址，跳过构建并保留当前对局。更新代码后，请等对局结束，在原终端按 Ctrl+C，再运行 `pnpm lan`。如果端口被其他程序占用，可以在 Windows CMD 中先运行 `set PORT=3031`，再运行 `pnpm lan`。

服务只绑定一张网卡。多网卡机器可以先在 PowerShell 设置 `$env:GAMES_HOST = '192.168.1.20'`，请将示例换成本机实际局域网 IPv4。端口可用 `$env:PORT = '3031'` 调整。仅在可信且允许设备互访的局域网中使用。详见 [多人服务接入说明](docs/multiplayer.md)。

## 通过公网与朋友联机

在已配置域名、Docker 和 Compose 的 Linux 服务器上，从项目根目录执行 `sh deploy/start.sh`。首次按提示输入域名并设置站点密码。Caddy 提供 HTTPS 和 WebSocket 代理，所有已发布游戏共用同一个网址。账号为 `player`，房主还可以单独设置房间口令。详见[公网部署与更新](docs/deployment.md)。

## 发布

把准备上线的游戏设为 `released`。运行 `pnpm check`、`pnpm build` 和 `pnpm preview` 核对结果。发布整个站点时上传刚刚全量构建的 `dist/`，避免夹带之前单独构建的测试游戏。仅发布单款游戏时可独立托管它的产物目录。

部署到 HTTP 静态服务器，访问目录时保留末尾的斜杠。静态托管只提供大厅和本地玩法，联机需要同时运行对应版本的 Node 服务。页面会请求同目录的 `catalog.json`。收藏和存档保存在当前浏览器，域名或端口不同会使用各自的存储。

详见 [游戏开发规范](docs/game-development.md) 和 [Codex 工作约定](AGENTS.md)。
