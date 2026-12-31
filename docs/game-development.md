# 游戏开发规范

## 目录与命名

每款游戏独占一个目录。以 `star-catcher` 为例，脚手架会生成以下文件。

```text
games/star-catcher/
├── game.json        # 大厅与构建工具共用的游戏信息
├── index.html       # 独立页面
├── README.md        # 玩法、操作、运行方式和资源授权
├── cover.webp       # 16:9 封面，建议 1280 × 720
└── src/
    ├── main.ts      # 入口和渲染初始化
    ├── game.ts      # 游戏状态与逻辑
    └── style.css    # 页面布局和样式
```

按需添加 `src/config.ts`、`src/input.ts`、`src/renderer.ts`、`src/entities/`、`src/scenes/` 和 `tests/`。图片、音频、字体和模型分别放在 `assets/images/`、`assets/audio/`、`assets/fonts/`、`assets/models/`。文件名用小写英文、数字和连字符，保持导入路径的大小写一致。

游戏 ID 应能说明玩法。仅允许小写英文字母、数字及单词间的单个连字符，避开 Windows 设备保留名。目录名与 ID 相同。展示名可以使用中文，改名时保持 ID 不变，以便保留链接、收藏和存档。

## game.json

```json
{
  "id": "star-catcher",
  "name": "接星星",
  "description": "左右移动篮子，在倒计时结束前接住星星。",
  "version": "0.1.0",
  "category": "arcade",
  "tags": ["反应", "单人"],
  "engine": "canvas",
  "cover": "cover.webp",
  "entry": "index.html",
  "platforms": ["desktop", "mobile"],
  "orientation": "any",
  "players": 1,
  "status": "developing",
  "createdAt": "2026-12-28"
}
```

| 字段                        | 约定                                                                          |
| --------------------------- | ----------------------------------------------------------------------------- |
| `id`、`name`、`description` | 唯一目录名、展示名、一句话玩法介绍                                            |
| `version`、`createdAt`      | 三段数字版本号和本地创建日期 YYYY-MM-DD                                       |
| `category`                  | 优先复用 casual、arcade、puzzle、action、strategy、sports，其他分类按原值展示 |
| `tags`                      | 字符串数组，可为空。用于搜索玩法和主题                                        |
| `engine`                    | 实际渲染方式，脚手架提供 vanilla、canvas 和 three                             |
| `cover`、`entry`            | 固定为 cover.webp 和 index.html                                               |
| `platforms`                 | desktop、mobile 中至少选一项，仅填写实际支持的平台                            |
| `orientation`               | any、portrait 或 landscape                                                    |
| `players`                   | 同时游玩的人数上限，正整数                                                    |
| `status`                    | draft 构思、developing 开发、testing 测试、released 发布、archived 归档       |

开发大厅在每次刷新时扫描 `games/` 下的非隐藏游戏目录。所有状态都需通过校验。清单按创建日期倒序排列，同日按 ID 排序。正式大厅只收录 released，其他状态可用单游戏命令运行和构建。

## 运行与隔离

多人游戏按 [联机服务接入说明](multiplayer.md) 增加游戏内的 `server/index.ts` 和 `shared/`。单机游戏沿用原结构。

- 大厅用同源 iframe 打开游戏，关闭时卸载页面。只接入受信任的本地游戏代码。同源页面共享浏览器存储。
- 使用 `DuelRoom` 的游戏自动接入大厅工具。自定义界面在组件中调用 `useStage`（`@shared/stage`），传入返回 `home`、`waiting`、`playing` 或 `finished` 的函数和退出回调。在对局与结算时提供 `MatchActions`（`@shared/multiplayer/MatchActions.vue`）展开大厅工具。独立打开时会自动隐藏大厅入口。
- 游戏入口导入 `@shared/theme`，使用 `:root[data-theme='light']` 和 `:root[data-theme='dark']` 设置背景、面板和文字。大厅通过同源消息传递主题，切换时无需重载对局。
- 从游戏目录引用资源，例如在 `src/main.ts` 中使用 `new URL('../assets/images/star.webp', import.meta.url).href`。构建时 Vite 会处理引用的资源。没有启用自动复制的 public 目录。
- 逻辑和渲染尽量分开。避免游戏之间互相导入。使用 `@shared/` 引用公共功能。公共模块不依赖具体游戏和大厅。
- 通过明确的玩家操作启动音频。实时玩法在失焦或切到后台时暂停，恢复时重置计时基准。退出时释放动画帧、计时器、音频和 WebGL 资源。

## 存档

在游戏的 `src/` 中使用公共工具。存储键形如 `games:star-catcher:high-score`。

```ts
import { gameStorage } from '@shared/storage'
import game from '../game.json'

const save = gameStorage(game.id)
const best = save.read<number>('high-score', 0)
save.write('high-score', Math.max(best, 100))
```

存档按 JSON 编码。存储不可用时读取返回默认值，写入返回 false。复杂存档应校验反序列化结果、保留版本号并处理旧版本迁移。大型数据使用独立的 IndexedDB 数据库。避免清空站点存储。

## 发布检查

- 替换示例玩法、封面和介绍。README 写清目标、操作、运行方式及素材来源和许可。
- 测试开局、计分或进度、结束、重玩、暂停恢复及静音等适用功能。检查从大厅再次进入后存档是否正确。
- 检查窗口缩放、支持的屏幕方向、触摸或键盘输入。确认开发控制台没有资源加载错误。
- 执行 `pnpm check` 和 `pnpm build:game <id>`。准备发布时更新版本及状态，全量构建并预览，从正式大厅实际打开游戏。
