# 像素游乐场 · Game Hub

一个仓库管理多个浏览器小游戏。游戏大厅基于 Vue 3，支持按名称、标签和分类查找游戏，支持收藏和最近游玩。每个游戏有自己的入口，能独立运行和构建。

## 快速开始

使用 Node.js 22.13+ 的 22.x 版本或 Node.js 24 及以上版本，包管理器使用 pnpm 11。以下命令都在仓库根目录运行。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开终端打印的本地地址。首次启动时大厅为空。在另一个终端创建第一个游戏，刷新大厅即可看到卡片。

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

## 常用命令

| 命令                                                        | 用途                                                          |
| ----------------------------------------------------------- | ------------------------------------------------------------- |
| `pnpm dev`                                                  | 启动大厅，开发时展示所有状态的游戏                            |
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
| `templates/`            | 公共骨架和三套渲染入口                 |
| `scripts/`              | 创建、校验、开发服务、构建及自动化测试 |
| `docs/`                 | 开发与发布约定                         |

## 发布

把准备上线的游戏设为 `released`。运行 `pnpm check`、`pnpm build` 和 `pnpm preview` 核对结果。发布整个站点时上传刚刚全量构建的 `dist/`，避免夹带之前单独构建的测试游戏。仅发布单款游戏时可独立托管它的产物目录。

部署到 HTTP 静态服务器，访问目录时保留末尾的斜杠。页面会请求同目录的 `catalog.json`。收藏和存档保存在当前浏览器，域名或端口不同会使用各自的存储。

详见 [游戏开发规范](docs/game-development.md) 和 [Codex 工作约定](AGENTS.md)。
