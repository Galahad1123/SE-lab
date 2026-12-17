# 宿主装配与配置清单

在仓库根目录使用 Node.js 24+，先按根锁文件执行 `pnpm install --frozen-lockfile`。无 pnpm 时也可以在新克隆用 `npm install`。三个入口都先通过 [createApp](createApp.ts) 装入内置图形和命令。

| 目的 | 命令 | 启用范围 |
| --- | --- | --- |
| 对照 Phase 1 | `node src/main.ts` | 仅内置，不导入可选包，树无额外标签 |
| 方式 A | `node src/main.ts --plugins` | [组合根](../main.ts) 里按顺序给出模块和带类型的导入函数 |
| 方式 B | `node src/main.ts --config plugins.config.json` | 只按所给文件的数组顺序装入启用项。与 `--plugins` 互斥 |

两个完整入口都按 stats、dir、box、modified-star 顺序加载，使用默认选项。可以先执行 `dir`，再逐行试以下会话。代码和配置装配应显示相同的树与统计结果。

```text
init
create box task 10 20 160 60 "开始"
set task label "结束"
tree
stats
undo
tree
```

## 方式 A 与方式 B 如何添加一个包

A 在 [main.ts](../main.ts) 的 `fromCode` 列表中追加一项。以现有统计命令为例，该行同时指定包目录和延迟导入函数，前者定位清单，后者让 TypeScript 检查默认类的构造签名和 Plugin 接口。路径基准是入口文件。添加自己的插件时应让两者指向同一个包。

```ts
{ module: './plugins/plugin-stats', load: () => import('./plugins/plugin-stats/index.ts') }
```

B 在配置里添加一项，无需改已有 TypeScript。下面是一份可放到仓库根目录的精简配置。完整版本见 [plugins.config.json](../../plugins.config.json)。

```json
{
  "plugins": [
    { "module": "./src/plugins/plugin-stats" },
    { "module": "./src/plugins/plugin-dir", "enabled": false }
  ]
}
```

- `plugins` 必须为数组，空数组只启用内置能力。模块名必填且非空。`enabled` 默认为 true，false 时跳过解析、求值和激活。可选的 `options` 是 JSON 对象，原样作为 `activate(ctx, options)` 的第二个参数传入，缺省是 undefined。命令行不会将参数转成插件选项。
- [PluginModule.resolve](PluginModule.ts) 用配置文件位置解析相对路径，不改变进程工作目录。支持 `./`、`../` 开头的文件或目录以及绝对路径。目录应像本仓库各包那样声明 `main`，指向可由运行环境直接执行的入口。裸包名和作用域包名由 `import-meta-resolve` 按 ESM 的 import 条件从配置所在位置解析，支持隐藏 package.json 的 exports。安装到 node_modules 的包应分发可执行的 JavaScript。
- 本地目录使用该目录自己的 `package.json`，直接指定入口文件则使用同目录清单。入口在 `dist/` 下时，建议配置插件根目录并用 `main` 指向入口。已安装的包按包名查找根清单。缺少清单时在执行入口前报告 `missing package.json`，继续加载下一项。默认导出为无参插件类，每次装配创建新实例。注册只允许在同步 `activate` 内完成。四类名称数组及接口详见 [接入指南](../../doc/PLUGIN_GUIDE.md) 和 [SDK](../public.ts)。
- 配置文件是执行本机插件代码的入口，应使用可信包。注册回滚只保护注册表，不能撤回模块求值时发生的外部操作。

## ADR · 配置及清单在何时校验

**问题**　只在启动后检查注册表，会让错误插件留下部分注册项。逐条校验配置也会产生歧义，最后一项格式错误时，前几个包已经执行。

**决定**　配置结构按整份文件校验，能力清单按单个包校验。两种装配都在第一行 CLI 输入前完成。

1. [PluginConfig.read](PluginConfig.ts) 先读完并检查所有条目。路径缺失、不可读、JSON 语法或结构错误、两种模式混用时输出 `error: invalid plugin config`，不加载任何可选包。
2. [PluginLoader.load](PluginLoader.ts) 先解析顶层入口、读取清单，再执行导入。顶层入口不存在时报 `error: plugin not found: <module>`，缺少默认导出时报 `error: plugin has no default export: <module>`。入口已定位后缺少内部依赖、求值或构造失败，使用 `error: plugin failed to activate: <name> (<reason>)`，将多行原因折成一行。
3. 两种装配只调用同一 [Registry.load](../extensions/Registry.ts)。它先验证清单结构，再给插件临时上下文。同步激活结束后，分别比较 shapes、commands、decorators、attributes 的名称集合。缺省为空，数组顺序不参与比较，实际注册顺序仍决定装饰器的拼接顺序。
4. 同类重名报 `error: duplicate registration: <category>/<name>`，集合不同报 `error: plugin manifest mismatch: <name> (declared: …, registered: …)`。这些错误及激活异常都会丢弃当前包的整批暂存项。保留先前成功的插件，接着加载下一项。

**代价**　清单无法预知插件实际会注册什么，必须执行激活才能完成比对。插件开发者要把需要注册的能力同步交给上下文。一个包失败只影响自身，若一组插件必须同时可用，应在业务侧另行检查。

## 验证与实现修正

在仓库根目录运行 `npm run verify`。现有 `npm test` 统一执行核心、加载器、接入差异、度量和双装配回放测试，`verify` 在测试前后分别执行类型检查与三份 Phase 1 兼容性回放。常规测试需要带 `final`、`p2-cli-core` 标签的完整 Git 历史，无需额外演示分支。仅检查核心仍可使用 `npm run test:core`。

[加载器测试](PluginLoader.test.ts) 最初的四组真实进程测试都失败，旧入口忽略了配置。接入后这四组通过，另用探针插件验证方式 A 的暂存回滚和选项。追加只提供 exports.import 的包时，单用 createRequire.resolve 会走 require 条件，报没有入口。为此将包名解析改为 import-meta-resolve 4.2.0，保留本地目录的 main 解析。根 package.json 和 pnpm-lock.yaml 只新增这一项运行依赖，没有用依赖元数据承担装配逻辑。补充两个清单测试后，复现了无清单的子目录误用宿主清单、构建目录的模块格式声明遮蔽包根清单这两种情况。按模块形式确定清单位置后，八组测试均通过。
