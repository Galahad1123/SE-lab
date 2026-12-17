# CLI 插件开发指南

[文档导航](../README.md#文档导航) · [架构与扩展点](README.md) · [验收步骤](VALIDATION.md) · [源码度量](../docs/metrics/README.md)

在仓库根目录用 Node.js 24+ 启动。默认只注册内置图形和命令。要体验可选插件，任选一种装配方式。

| 启动命令 | 可选插件来自 |
|---|---|
| `node src/main.ts --plugins` | [组合根](../src/main.ts)的代码清单 |
| `node src/main.ts --config plugins.config.json` | [根配置文件](../plugins.config.json)的 `plugins` 数组 |

两种方式默认都按 stats、dir、box、modified-star 的顺序加载。输入 `help` 可看到新增命令，`dir` 在初始化画布前即可使用。

## 从一个命令插件开始

以 [stats 包](../src/plugins/plugin-stats/) 为例，在独立目录中组织插件。

1. 实现 [StatsCommand](../src/plugins/plugin-stats/StatsCommand.ts) 一类的命令对象，提供 `name`、`syntax`、`requiresDocument` 和同步的 `execute`。只读命令可使用 `context.document` 快照，直接返回显示文本，不调用编辑接口。
2. 让[插件类](../src/plugins/plugin-stats/StatsPlugin.ts)在同步的 `activate(context, options)` 中注册命令实例。每个类使用同名文件，由 [index.ts](../src/plugins/plugin-stats/index.ts) 默认导出可无参构造的插件类。插件只从[公开 SDK](../src/public.ts) 引用内核类型。
3. 在[包清单](../src/plugins/plugin-stats/package.json)中用 `main` 指向入口，`contributes.commands` 声明命令名。类似地，图形、树标签和属性处理器分别使用 `shapes`、`decorators`、`attributes`。省略的类别视为空列表，显式 `null` 无效。
4. 接入方式 A 时在组合根的 `fromCode` 列表添加包路径和导入函数。接入方式 B 时只在配置的数组里添加一项，例如 `{"module":"./src/plugins/plugin-stats"}`。已有同一插件时勿重复添加。

## 选择扩展点

| 需求 | 注册方法与工作方式 | 可参考的实现 |
|---|---|---|
| 新增命令 | `registerCommand` 注册 `Command`。无需文档时声明 `requiresDocument = false`。修改文档时通过 `context.edit` 提交一次编辑。 | [DirCommand](../src/plugins/plugin-dir/DirCommand.ts) 通过 [Directory](../src/plugins/plugin-dir/Directory.ts) 访问目录，真实实现为 [NodeDirectory](../src/plugins/plugin-dir/NodeDirectory.ts)。 |
| 创建或读回图形 | `registerShape` 注册 `ShapeProvider`。创建按类型名查找，读回时优先匹配 `svgTag` 和 `data-kind` 对应的 `svgKind`，再尝试该标签的通用提供器。 | [BoxProvider](../src/plugins/plugin-box/BoxProvider.ts) 还原 [Box](../src/plugins/plugin-box/Box.ts)。缺少插件时文件中的框降级为普通分组。 |
| 扩展属性 | `registerAttribute` 注册 `AttributeHandler`。每次 `handles` 使用隔离快照。零命中走原白名单，多命中拒绝。唯一命中的 `apply` 在同一草稿上修改所有部件，抛错则整次回滚，撤销和重做历史不变。 | [BoxAttributes](../src/plugins/plugin-box/BoxAttributes.ts) 把 `fill` 和 `label` 分别转给内部矩形和文字。 |
| 给结构树加标签 | `registerDecorator` 注册 `TreeDecorator`。用 `decorate` 返回单行标签或空串，根行的 `shape` 为 `undefined`。非空标签按注册顺序用一个空格拼接。 | [BoxTypeLabel](../src/plugins/plugin-box/BoxTypeLabel.ts) 和 [ModifiedStar](../src/plugins/plugin-modified-star/ModifiedStar.ts) 可同时显示。后者通过 `onEvent` 维护实例状态，修改传播到祖先，撤销回保存点后清星。 |

### 图形的读取时机

[ShapeProvider](../src/extensions/contracts.ts) 默认在闭标签调用一次 `read`，此时文本和子树完整。复合图形可直接检查必需部件，校验失败将拒绝整个文档。图形的 `clone()` 要保留具体类型、属性和子树，保存所需的额外标记由 `serializationEntries()` 提供。

[内置提供器](../src/plugins/builtin-shapes/BuiltinShapeProvider.ts) 使用 `readOnOpen = true`，在开标签时先校验类型和属性，保持 Phase 1 的报错顺序。此时传给 `read` 的文本和子列表为空，返回值必须能通过初始校验。随后编解码器调用 `appendText`，通过 `Container.insert` 挂接已完成的子节点。需要完整子树的插件保留默认设置。

## 装配与失败处理

- [加载器](../src/host/PluginLoader.ts)按顺序创建独立实例，跳过 `enabled: false` 的条目，将可选的 `options` 对象原样传给 `activate`。相对路径从配置文件所在目录解析。安装包的 `exports` 按当前 Node 进程的 ESM 导入条件选择，包括适用的 `module-sync` 和 `--conditions`。
- 两种方式都调用 [Registry.load](../src/extensions/Registry.ts)。它先暂存当前插件的注册，激活结束再逐类比较声明与实际名称集合。同类重名、清单不符或激活失败都会丢弃本包的全部注册，保留已成功的插件并继续加载。插件在当前进程中执行，注册回滚无法撤销插件自己的文件操作。
- 顶层模块未找到和模块内部依赖失败分别诊断。启动诊断折成单行，无法转换为文本的异常显示为 `unprintable error`。配置文件整体无效时仅启用内置能力。具体错误格式见[装配说明](../src/host/README.md)。

运行 `npm run demo:extensions` 可查看四个扩展点协作的最小会话。自查插件行为与接入范围时参见[验收步骤](VALIDATION.md)。
