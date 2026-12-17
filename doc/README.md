# Phase 2 · SVG 编辑器的插件式重构

[文档导航](../README.md#文档导航) · [插件开发](PLUGIN_GUIDE.md) · [验收步骤](VALIDATION.md) · [源码度量](../docs/metrics/README.md) · [Phase 1 设计](phase1.md)

一次 `set n1 label "处理数据"` 说明了重构的边界。命令根据 id 找到目标，属性处理器决定改哪个部件，编辑器负责把整次操作作为一条历史提交。标签插件从编辑事件得知哪些行变化。执行 `undo` 时，文档和标签都回到编辑前的状态。这些步骤共用同一个注册表。

## 1. 从固定分派到注册装配

| 变化点 | Phase 1 的 final | Phase 2 |
|---|---|---|
| 命令 | Cli 在构造时登记所有闭包 | Cli 按名查注册表，命令实例提供语法、文档前置条件和执行行为 |
| 图形 | ShapeFactory 存六种类型及构造器 | 工厂通过 ShapeProvider 创建或读回。内置图形和 box 分包注册 |
| 属性 | set 转交 Shape.set 的类型白名单 | 先选择 AttributeHandler，无命中再用原规则 |
| 结构树 | TreeFormatter 直接输出每行 | 渲染器接受行尾回调。Runtime 按顺序调用装饰器 |
| 启动 | 入口创建固定的 CLI 对象 | 宿主组装内置能力，再按代码或配置装入可选包 |

### Phase 1 依赖图

![Phase 1 模块依赖图](images/phase1-dependencies.svg)

<details>
<summary>查看 PlantUML 源码</summary>

```plantuml
@startuml
left to right direction
component "main / readline" as Main
component "Cli\n内置命令闭包" as CLI
component "Editor / EditCommand" as Editor
component "SvgDocument / Shape" as Domain
component "ShapeFactory\n固定类型表" as Factory
component "六种具体图形" as Shapes
component "SvgFileStore / SvgCodec" as IO
component "TreeFormatter" as Tree
Main --> CLI
CLI --> Editor
CLI --> Factory
CLI --> IO
CLI --> Tree
Editor --> Domain
Tree --> Domain
Factory --> Shapes
Shapes --> Domain
IO --> Factory
@enduml
```

</details>

### Phase 2 依赖图

![Phase 2 模块依赖图](images/phase2-dependencies.svg)

<details>
<summary>查看 PlantUML 源码</summary>

```plantuml
@startuml
top to bottom direction
package "装配处" {
  component "main / createApp" as Main
  component "PluginLoader\nPluginConfig / PluginModule" as Loader
}
package "插件" {
  component "builtin-shapes\nbuiltin-commands" as Builtins
  component "stats / dir\nbox / modified-star" as Optional
}
package "内核" {
  component "public.ts / contracts.ts" as SDK
  component "Registry" as Registry
  component "Cli / Runtime" as Runtime
  component "Editor / EditCommand" as Editor
  component "SvgDocument / Shape / Container" as Domain
  component "ShapeFactory" as Factory
  component "SvgFileStore / SvgCodec" as IO
  component "TreeFormatter" as Tree
}
Main --> Builtins
Main --> Optional : 代码装配
Main --> Loader
Main --> Runtime
Main --> Registry
Main --> IO
Main --> Factory
Loader --> Registry
Loader ..> Optional : 配置装配时动态加载
Builtins --> SDK
Optional --> SDK
SDK --> Domain
Registry --> SDK
Runtime --> Registry
Runtime --> Editor
Runtime --> Tree
Runtime --> SDK
Editor --> Domain
Tree --> Domain
Factory --> SDK
IO --> Factory
IO --> Domain
@enduml
```

</details>

箭头从使用方指向依赖。虚线表示按模块名在运行时导入。插件只从[公开 SDK](../src/public.ts)获取领域抽象与契约，内核不导入插件或宿主。[架构测试](../test/architecture.test.ts)检查依赖方向和运行类的同名文件约束。各包的 index.ts 保留稳定导出。

## 2. 扩展点清单

[接口声明](../src/extensions/contracts.ts)定义四类同步契约。[Registry.load](../src/extensions/Registry.ts) 校验每个实例的名称、必需方法和元数据。无参启动时，内置提供者和命令仍通过相同的注册协议装配。

| 接口与职责 | 调用位置 | 实际实现 | 未启用可选插件 | 违反契约 |
|---|---|---|---|---|
| ShapeProvider 创建并读回图形 | [ShapeFactory.create、readOnOpen、read、check](../src/domain/ShapeFactory.ts) 与 [SvgCodec.decode](../src/infrastructure/SvgCodec.ts) | [BuiltinShapeProvider](../src/plugins/builtin-shapes/BuiltinShapeProvider.ts) 的六个实例与 [BoxProvider](../src/plugins/plugin-box/BoxProvider.ts) | 保留 rect、circle、ellipse、line、text、g。未知类型报错，未识别的 g 标记降级 | 注册时拒绝重复的标签与种类组合。创建和读回检查 Shape 实例及 id，异步结果报 `invalid shape provider result` |
| Command 声明语法并执行命令 | [Cli.execute](../src/cli/Cli.ts) 与 [Runtime.help](../src/application/Runtime.ts) | [BuiltinCommand](../src/plugins/builtin-commands/BuiltinCommand.ts) 的 19 个实例、[StatsCommand](../src/plugins/plugin-stats/StatsCommand.ts)、[DirCommand](../src/plugins/plugin-dir/DirCommand.ts) | help 只列内置命令。执行未注册命令报 `unknown command` | 缺少语法、执行方法或文档条件时拒绝注册。非字符串或异步结果报 `invalid command result` |
| TreeDecorator 提供行尾标签，可选接收事件 | [Runtime.tree、notify](../src/application/Runtime.ts) 为 [TreeFormatter.tree](../src/cli/TreeFormatter.ts) 提供行尾回调 | [BoxTypeLabel](../src/plugins/plugin-box/BoxTypeLabel.ts) 与 [ModifiedStar](../src/plugins/plugin-modified-star/ModifiedStar.ts) | 行尾无额外空格和标签，保留 final 的字节输出 | 非单行结果或抛错时跳过该标签，记录 `error: decorator failed`，其他装饰器继续 |
| AttributeHandler 判断命中并修改相关部件 | [Runtime.setAttribute](../src/application/Runtime.ts) 选择处理器，[EditCommand.execute](../src/application/EditCommand.ts) 执行一次草稿事务 | [BoxAttributes](../src/plugins/plugin-box/BoxAttributes.ts) 处理框体 fill 和 label | 无命中走 [Shape.set](../src/domain/Shape.ts) 白名单，普通 rect 不能设置 label | 非布尔判定、多个命中、异步写入或抛错均终止操作，不提交部分修改 |

[独立探针](../test/fixtures/probe-plugin/)用一组额外的形状和命令验证四个扩展点，未加入默认启动。

## 3. 两种装配与配置

[createApp](../src/host/createApp.ts) 先装配内置图形和命令，向工厂、运行时和 CLI 注入同一个注册表。外层 [main.ts](../src/main.ts) 在读取第一行输入前完成插件加载。无参数启动只提供内置能力，可用 `createApp({ builtins: false })` 构造空注册表做独立测试。

- **方式 A**　运行 `node src/main.ts --plugins`。在组合根的 `fromCode` 列表中指定包目录和延迟导入函数。前者提供清单，后者由 TypeScript 检查默认类。两者必须指向同一个包，评审接入时应一并核对。
- **方式 B**　运行 `node src/main.ts --config plugins.config.json`。使用 [PluginConfig.read](../src/host/PluginConfig.ts) 检查整份文件。以下示例只启用 stats，完整的[根配置](../plugins.config.json)依次启用 stats、dir、box、modified-star。

```json
{
  "plugins": [
    { "module": "./src/plugins/plugin-stats" },
    { "module": "./src/plugins/plugin-dir", "enabled": false }
  ]
}
```

`plugins` 为有序数组。每项包含非空字符串 `module`，可选布尔值 `enabled` 和对象 `options`。禁用项不解析、不导入。相对路径从配置文件所在目录起算，目录使用自身的 package.json 和 main，直接指定入口文件时用同目录清单。裸包名按当前进程的 ESM 导入条件选择入口，按包名定位根清单。插件默认导出无参类，选项作为 `activate(context, options)` 的第二个参数原样传入。

[PluginLoader](../src/host/PluginLoader.ts) 的两个入口共用同一个加载方法。配置文件无效时报告 `error: invalid plugin config`，保留内置命令。顶层模块缺失、没有默认导出、激活抛错、清单不符和同类重名的诊断与处理见[装配说明](../src/host/README.md)。模块已经定位后，求值、依赖或构造阶段失败归入插件启动失败，避免把内部依赖误报为顶层包丢失。

## 4. 命令与目录适配器

命令扩展与编辑历史各有一个 Command。前者是 [SDK 命令接口](../src/extensions/contracts.ts)，用于分派、显示语法和约束文档前置条件。后者是 [application/Command](../src/application/Command.ts)，由 Editor 管理执行、撤销和重做。只读命令不会产生历史单元。

`stats` 沿 [SvgDocument.all](../src/domain/SvgDocument.ts) 返回的深度优先顺序遍历。按首次出现顺序输出叶子类型，g 和 box 计入容器，根不计，空文档输出 `(total 0, containers 0)`。

`dir` 在尚未创建文档时也可使用，工作目录始终是进程当前目录。文件系统 API 和显示逻辑在以下边界分开。

| 适配器角色 | 实体 | 职责 |
|---|---|---|
| 客户端 | [DirCommand](../src/plugins/plugin-dir/DirCommand.ts) | 只依赖 Directory，处理参数、错误、次序和格式 |
| 目标接口 | [Directory](../src/plugins/plugin-dir/Directory.ts) | 提供 cwd 和 list，目录项只暴露名称及是否为目录 |
| 适配器 | [NodeDirectory](../src/plugins/plugin-dir/NodeDirectory.ts) | 转换 Dirent，并由 [DirPlugin](../src/plugins/plugin-dir/DirPlugin.ts) 在激活时注入 |
| 被适配者 | Node 的 process.cwd 和 fs.readdirSync | 返回实际进程路径和直接子项 |

目录优先，各组按名称的 UTF-16 码元升序排列。保留隐藏项，忽略 `.` 和 `..`，不跟随符号链接，特殊项归入 `[FILE]`。两类标记后均有两个空格。空目录显示 `(empty directory)`，访问失败给出路径。验证覆盖[替身和临时目录](../src/plugins/plugin-dir/dir.test.ts)及[查询前后的文档与历史](../src/plugins/test/commands.test.mjs)。

## 5. 架构决策记录

### ADR-001 · 同一次 set 只提交一份草稿

`handles` 通过公开的 AttributeContext 拿到目标与文档的独立快照。BoxAttributes 用具体的 Box 类型和属性名判断是否负责，借助 `part` 与 `set` 修改受保护的部件。没有处理器时保留白名单，多于一个则报 `ambiguous attribute handler`。拒绝歧义使加载顺序无法悄悄改变属性含义。

唯一命中的处理器在草稿上执行。成功后先验证整棵树，再保存编辑前后的快照。部分修改后抛错会丢弃草稿，保留文档和两侧历史。撤销和重做恢复完整快照，成本随文档大小增加。[回归测试](../test/extensions.test.ts)覆盖多部件修改、冲突、草稿引用泄漏与异常。

### ADR-002 · 读回时先确定提供者，复合图形等待完整子树

[ShapeFactory](../src/domain/ShapeFactory.ts) 优先按标签和 data-kind 找专用提供者，再选择同标签的通用提供者。无 box 插件时，`<g data-kind="box">` 降级为普通分组，子图形仍可编辑，再次保存不保留专用标记。已安装插件且结构损坏时拒绝整个读入，保持原文档和历史。

[SAX 编解码器](../src/infrastructure/SvgCodec.ts) 先预留所有显式 id 并查重。默认提供者在闭标签收到完整文本和子树。内置提供者显式选择 `readOnOpen`，在开标签读取类型和属性，后续逐步接收文本及孩子。这让父级错误仍先于子级错误报告，也让 box 能在拿到两个必要部件以后再校验。见[读取顺序回归](../test/svg-read-order.test.ts)。

### ADR-003 · 由复合图形声明结构不变量

[Box](../src/plugins/plugin-box/Box.ts) 是 Container，移动和缩放会递归到子节点。`create box n ...` 生成 n-rect 和 n-label，加入文档前检查整棵子树的 id。框允许嵌套和整体删除，拒绝解组。必需部件必须是框的直接子节点且类型正确，直接删除、移走或分组导致不变量失效时整次编辑回滚。

创建、平移和属性反馈由图形提供。标题撤销文案在编辑前记录，避免连续改名后读到新标题。树继续使用 final 的几何属性格式，(box) 只由标签插件追加。见[结构保护与读回测试](../src/plugins/test/box.test.mjs)。

### ADR-004 · 按内容判断未保存变化，自底向上传播

[ModifiedStar](../src/plugins/plugin-modified-star/ModifiedStar.ts) 用实例字段保存基线和变化集合。init 建立空画布基线。成功保存或读入重建基线。比较画布尺寸、类型、排序后的属性、文本与有序子节点 id，新建节点立即标星。任一子树变化会让祖先标星，撤销到保存点或手动改回原值时清星。失败操作不更新基线。

装饰器接收快照，生成单行字符串。宿主沿注册顺序以一个空格拼接非空标签，根行没有 shape。默认四包配置下为 `g#n (box) *`。单个标签出错时其他标签仍可显示。见[独立状态机](../src/plugins/plugin-modified-star/star.test.ts)和[两种顺序的组合验证](../src/plugins/test/modified-star.test.mjs)。

### ADR-005 · 配置先整体校验，插件逐包原子提交

配置结构先全部验证，避免后半份格式错误时前面的插件已经执行。每个插件的 [package.json 示例](../src/plugins/plugin-box/package.json)通过 contributes 声明 shapes、commands、decorators 和 attributes。缺省类别视为空数组，显式 null、重复声明和未知类别均无效。

激活期间所有注册写入临时表。同步激活结束后逐类核对名称集合，顺序不影响清单比较。同类重复注册、清单不一致或激活失败时放弃当前包，保留成功的包并继续。注册上下文随后关闭。注册回滚只保护注册表，插件自己的外部操作无法撤回，因此只加载可信包。见[注册与异常测试](../src/host/PluginLoader.test.ts)。

## 6. 迭代证据与质量保证

| 阶段 | 核对入口 |
|---|---|
| 基线及内核重构 | `final` 对照 `79013d1`。由 Git 历史回算的[交接度量](../docs/metrics/p2-cli-core.md)保留了当时的源码范围 |
| 命令、复合图形、标签 | `af04bfb`、`22b7446`、`59c3e02` 独立接入。源码边界和必要样本变更见[差异检查](../src/host/verify/README.md) |
| 两种装配 | [代码版 406eca1](https://github.com/Nozomi-Kitauji/SE-lab/commit/406eca1dfb61777b80987ace475069436b237a80) 和 [配置版 18fc627](https://github.com/Nozomi-Kitauji/SE-lab/commit/18fc6274dcd922d85b21eb034d04191712252c1f) 共享父提交 `4be3960`，均使用各自的入口与当时的预期输出 |
| 发布复核 | [冻结度量](../docs/metrics/freeze.md)列出每个运行文件的职责、行数与圈复杂度。[复算说明](../docs/metrics/README.md)区分内置和可选插件，并排除测试、构建产物和独立编辑器扩展 |

复杂度从单一的 Cli 转移到命令、运行时和注册表。内核增加了冲突处理、隔离快照和契约校验，整个程序的路径数随功能增加。单看复杂度合计无法判断可扩展性。接入一个插件是否仍需修改内核，可以直接用两次接入提交的文件差异和跨版本回放核实。

### AI 协作中实际发现并修正的问题

- 早期配置版只有配置文件变更，原入口忽略了 `--config`。改用两个历史入口分别执行后复现失败。随后以已有双装配的提交为共同父版本，独立验证接入前后及两份输出。
- 仅按入口最近的清单查找会误读父包或 dist 的模块声明。现按指定目录、文件或包名确定清单边界，并用 Node 原生导入对照默认和自定义条件。
- 只检查常规 Error 漏掉了无法转成字符串的异常。真实子进程测试验证，即使错误消息本身抛错，加载器仍给出单行诊断并继续启动。
- 只对齐正常 SVG 会话会遗漏首条错误顺序变化。补充父子节点同时出错、嵌套框和混合文本回归，再对照 final。
- Windows 自动换行会污染逐字节比较。预期文件固定为 LF，兼容已有 CRLF 样本，原始输出和保存文件不做转换。

[验收步骤](VALIDATION.md)包含统一测试、固定目录、两份历史演示和发布复核的完整命令。
