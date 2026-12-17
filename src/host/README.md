# 宿主装配与配置清单

在仓库根目录使用 Node.js 24+，先按根锁文件执行 `pnpm install --frozen-lockfile`。无 pnpm 时也可以在新克隆用 `npm install`。三种启动方式都由 [createApp](createApp.ts) 装入内置图形和命令。

| 目的 | 命令 | 启用范围 |
| --- | --- | --- |
| 对照 Phase 1 | `node src/main.ts` | 仅内置，不导入可选包，树无额外标签 |
| 方式 A | `node src/main.ts --plugins` | [组合根](../main.ts) 里按顺序给出模块和带类型的导入函数 |
| 方式 B | `node src/main.ts --config plugins.config.json` | 只按所给文件的数组顺序装入启用项。与 `--plugins` 互斥 |

方式 A 和仓库自带的配置都按 stats、dir、box、modified-star 的顺序加载[可选插件](../plugins/README.md)，使用默认选项。可以先执行 `dir`，再逐行试以下会话。代码和配置装配应显示相同的树与统计结果。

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

`plugins` 必须为数组，空数组只启用内置能力。每项都要有非空字符串 `module`。可选字段 `enabled` 默认为 `true`。设为 `false` 的条目也要符合配置结构，但不解析模块、不执行代码、不激活。可选的 `options` 是 JSON 对象，原样作为 `activate(ctx, options)` 的第二个参数传入，缺省为 `undefined`。

### 模块与清单定位

[PluginModule.resolve](PluginModule.ts) 以配置文件所在目录为基准解析路径，不改变 CLI 的工作目录。

| `module` 写法 | 入口与清单 |
|---|---|
| 本地目录，如 `./plugins/chart` | 读取目录自己的 `package.json`，通过 `main` 定位入口。即使入口在 `dist/`，也保留包根的插件清单 |
| 本地文件，如 `../chart/index.js` | 使用文件所在目录的 `package.json`。本地文件和目录也可传绝对路径 |
| 裸包名或作用域包名，如 `@svgframe/chart` | 从配置文件所在位置按 ESM 条件解析入口，按包名查找根清单。支持 `exports` 隐藏 `package.json` 的包 |

Node.js 24 的包入口会受启动参数影响。`PluginModule.importConditions` 借助 `node:module` 的 `registerHooks`，在同步调用 `import.meta.resolve('node:module')` 时取得当前进程的 ESM 条件，包括启用时的 `module-sync` 和通过 `--conditions` 指定的自定义条件。在 `finally` 中解除临时钩子后，`import-meta-resolve` 使用该条件集合和配置文件 URL 选择入口。钩子只处理这一次内部查询，实际导入插件时已经移除。

安装到 `node_modules` 的包应分发可执行的 JavaScript。默认导出为无参插件类，每次装配创建新实例。只允许在同步 `activate` 内注册扩展。接口见 [SDK](../public.ts) 和[扩展契约](../extensions/contracts.ts)。配置可以执行本机代码，应使用可信包。注册回滚只保护注册表，无法撤回模块求值时发生的外部操作。

## ADR · 配置及清单在何时校验

**问题**　若边读配置边装配，文件末尾的非法条目可能导致前半份配置已经生效。若在注册后才核对清单，失败的插件可能留下部分注册项。

**决定**　两种装配都在 CLI 处理第一行输入前完成。方式 B 先校验整份配置。随后两种方式都按顺序逐包装配。

1. [PluginConfig.read](PluginConfig.ts) 一次检查所有配置条目。配置路径缺失、不可读、JSON 语法或结构错误、两种模式混用时输出 `error: invalid plugin config`，仅启用内置能力。
2. [PluginLoader.load](PluginLoader.ts) 解析顶层入口并读取清单，再导入模块。未找到顶层模块时报告 `error: plugin not found: <module>`，缺少默认导出时报告 `error: plugin has no default export: <module>`。本地目录缺少自己的清单时，在执行入口前以 `missing package.json` 为由拒绝该包。
3. 两种方式都调用 [Registry.load](../extensions/Registry.ts)。它先检查清单结构，再用临时上下文调用插件。同步激活结束后，逐类比较 `shapes`、`commands`、`decorators`、`attributes` 的声明和实际注册名称集合。省略表示空列表，显式 `null` 和重复的声明名无效。数组顺序不参与比较，实际注册顺序决定装饰器的拼接顺序。
4. 同类注册名重复时报 `error: duplicate registration: <category>/<name>`，集合不同时报 `error: plugin manifest mismatch: <name> (declared: …, registered: …)`。内部依赖缺失、模块求值、构造或激活失败时报告 `error: plugin failed to activate: <name> (<reason>)`。当前包的暂存项全部丢弃，先前成功的插件保留，后续插件继续装配。

**错误输出**　宿主将诊断中的换行符和 Unicode 行、段分隔符折成空格。模块或构造器可能抛出任意值。即使读取 `message` 或转换为字符串时再次抛错，宿主也会以 `unprintable error` 为原因输出单行诊断并继续启动。

**代价**　清单无法预知插件实际会注册什么，必须执行激活才能完成比对。事务范围限于单个插件，若一组插件必须同时可用，业务侧需要另行检查。

## 验证与实现修正

在带有 `final` 和 `p2-cli-core` 标签的完整克隆中运行 `npm run verify`。它依次执行类型检查、`npm test` 和 Phase 1 兼容性回放。`npm test` 已包含核心、加载器、各插件的独立及集成测试、接入差异、度量和[当前版本的双装配回放](verify/README.md)。额外的历史演示只在显式使用 `--history` 时运行。

- [加载器测试](PluginLoader.test.ts) 最初发现旧入口忽略配置。接入后又用探针插件核对方式 A 的选项与回滚。临时包复现过无清单的子目录借用宿主清单、构建目录的模块格式声明遮蔽包根清单，现按模块形式分别定位。
- 仅使用 `createRequire.resolve` 会误走 `require` 条件，找不到仅声明 `exports.import` 的包。宿主因此引入运行依赖 `import-meta-resolve@4.2.0` 并更新锁文件。其默认条件仍可能选错备用入口，[条件解析测试](PluginModule.test.ts) 用同样的启动参数分别运行原生 `import` 和配置装配，核对默认、自定义及关闭 `module-sync` 时的结果。
- 模块求值时抛出 `Object.create(null)` 曾让诊断代码再次抛错，导致 CLI 退出。回归用例还覆盖构造器抛错、读取异常消息失败、多行内容，并检查前后两个正常插件和内置命令仍能执行。
