# SVG 编辑器 · Phase 2

用命令编辑 SVG、按 id 查找元素、组合图形，并通过插件扩展图形、命令、属性行为和树标签。默认启动保留 Phase 1 的六种图形与 19 条命令。

## 文档导航

按 Phase 2 任务书第 7 节第 3、4 项的要求，架构文档放在 `doc/`，度量报告和生成脚本放在 `docs/metrics/`。

| 交付路径 | 阅读入口 |
|---|---|
| `doc/README.md` | [架构与扩展点清单](doc/README.md) · [插件开发指南](doc/PLUGIN_GUIDE.md) · [验收步骤](doc/VALIDATION.md) |
| `docs/metrics/` | [冻结报告](docs/metrics/freeze.md) · [度量口径与复算步骤](docs/metrics/README.md) · [生成脚本](docs/metrics/report.ts) |

## 启动

使用 **Node.js 24+** 和 Git。在仓库根目录执行以下命令。项目直接运行 TypeScript 源码，无需编译到 dist。

```sh
node --version
pnpm install --frozen-lockfile
node src/main.ts --plugins
```

没有 pnpm 时可在新克隆中使用 `npm install --package-lock=false`。建议在同一目录只使用一种包管理器。Windows PowerShell 若限制执行 npm.ps1，可运行 `npm.cmd`。

| 入口 | 行为 |
|---|---|
| `node src/main.ts` 或 `npm run cli` | 只装载内置命令和图形，不附加标签 |
| `node src/main.ts --plugins` | 按[组合根](src/main.ts)的顺序装载 stats、dir、box 和 modified-star |
| `node src/main.ts --config plugins.config.json` | 使用[配置文件](plugins.config.json)，默认示例和代码装配启用相同的四个包 |

## 试一张流程图

先用任一完整装配方式启动。以下是可直接粘贴的输入。每行执行一条命令，`#` 开头的行会被忽略。

```text
init 400 200
create box n 20 40 120 60 "起点"
set n label "开始"
tree
stats
undo
```

其中 `tree`、`stats` 和 `undo` 依次输出以下内容。一个框包含矩形和文字，统计时算一个容器、两个叶子。两条查询不占撤销步骤，撤销直接恢复原来的标题。

```text
svg (400x200) *
└── g#n (box) *
    ├── rect#n-rect x=20 y=40 width=120 height=60 fill=#4a90d9 *
    └── text#n-label x=40 y=75 "开始" *
rect: 1  text: 1  (total 2, containers 1)
box#n label restored: "起点"
```

输入 `help` 查看当前可用的命令。用 `save diagram.svg` 保存，再执行 `tree` 可以看到星号消失。输入 `dir` 可查看启动进程的当前目录，不需要先建立画布。交互终端显示 `svg>`，重定向输入时不输出提示符。

## 复验

使用包含 `final`、`p2-cli-core` 和完整历史的 Git 克隆。下载的 ZIP 缺少历史对象，不能用于基线回放或度量核对。

```sh
npm run verify
node docs/metrics/report.ts HEAD --check
```

第一条执行类型检查、内核和插件测试、宿主及度量测试、双装配对比和 Phase 1 回放。第二条从当前提交读取冻结报告，校验运行源码与统计结果。另可在[历史演示](src/host/verify/README.md)中取回两份独立的 box 接入提交，复查改动范围及保存文件。

发布 `p2` 后，用 `node docs/metrics/report.ts p2 --check` 输出并核对从 `final` 到标签的实际增量。详见[度量口径](docs/metrics/README.md)。
