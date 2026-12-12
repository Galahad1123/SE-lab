# Phase 2 CLI 内核设计与交接

## 1. 当前范围

本次完成组内第 1 项：CLI 内核、四个扩展点、六种内置图形与 19 条内置命令的插件化、CLI 文档整合和基础验证。

| 内容 | 状态 / 接续负责人 |
|---|---|
| 四个扩展点与公开 SDK | 已完成，`src/public.ts` |
| 文档、编辑事务、撤销重做、复合图形校验 | 已完成 |
| 内置图形与命令插件化 | 已完成，默认装配保持 Phase 1 行为 |
| 同一注册路径、清单校验、重名检测、失败回滚 | 已完成，供两种装配共同调用 |
| 四扩展点契约示例、回归测试与 final 比较 | 已完成 |
| stats / dir / box / modified-star | 第 2 项负责人；不在默认装配中 |
| 配置加载器、完整 A/B 演示与对比、Git 历史度量 | 第 3 项负责人 |
| VSCode 扩展 | 第 3 项负责人 |
| dsh 插件 | 第 4 项负责人 |
| tag p2 | 全组集成验收后创建；本次不将框架提交冒充最终交付 |

第一阶段的设计与个人检查记录保存在 [phase1.md](phase1.md)。本文件是当前 CLI 说明；VSCode / dsh 的最终说明由对应负责人补充或链接。

## 2. 模块边界与架构

| 路径 | 职责 | 度量分类建议 |
|---|---|---|
| src/domain | Shape、Container、SvgDocument、注入注册表的 ShapeFactory | 内核 |
| src/application | Editor、内部撤销 Command、EditCommand、Runtime | 内核 |
| src/extensions | 四扩展点契约、PluginContext、原子 Registry | 内核 |
| src/cli | 分词、分发、通用树格式化；不实例化业务插件 | 内核 |
| src/infrastructure | 通用 SVG 编解码与文件存储适配 | 内核 |
| src/public.ts | 插件唯一公开 SDK 入口 | 内核 |
| src/host、src/main.ts | 插件实例化、启动装配、REPL；后续动态加载器所在位置 | 装配处 |
| src/plugins/builtin-shapes | 六种具体图形、ShapeProvider 类与包清单 | 插件 |
| src/plugins/builtin-commands | 19 条内置命令实例、参数规则与 help 文案 | 插件 |
| test、scripts、doc | 验证、演示、文档；不计入运行代码三类 | 单独列出 |

下表只是度量范围约定，不替代第 3 项负责人的 Git 历史度量脚本和 `docs/metrics/` 产物。

### 重构前（final）

```plantuml
@startuml
component "main / readline" as Main
component "Cli\n内置命令闭包与装配" as CLI
component "Editor / EditCommand" as Editor
component "ShapeFactory\n硬编码六种类型" as Factory
component "六种具体 Shape / Group" as Shapes
component "SvgCodec / SvgFileStore" as IO
component "TreeFormatter" as Tree
Main --> CLI
CLI --> Editor
CLI --> Factory
CLI --> IO
CLI --> Tree
Factory --> Shapes
IO --> Factory
@enduml
```

### 重构后

```plantuml
@startuml
package "装配处" {
  component "main / createApp\n后续配置加载器" as Host
}
package "插件" {
  component "builtin-shapes" as Shapes
  component "builtin-commands" as Commands
  component "其他组员插件" as Optional
}
package "内核" {
  component "public.ts / 四扩展点" as SDK
  component "Registry" as Registry
  component "Cli / Runtime" as Runtime
  component "Editor / EditCommand / SvgDocument" as Model
  component "ShapeFactory / SvgCodec" as Codec
  component "TreeFormatter" as Tree
}
Host --> Shapes
Host --> Commands
Host --> Optional
Host --> Registry
Host --> Runtime
Shapes --> SDK
Commands --> SDK
Optional --> SDK
Registry --> SDK
Runtime --> Registry
Runtime --> Model
Runtime --> Tree
Codec --> SDK
Codec --> Model
@enduml
```

内核不导入 `plugins/` 或 `host/`。插件不导入内核内部实现或宿主，仅导入 SDK 与自身模块；这一边界有自动测试。内核内部仍可组合具体基础服务，限制针对业务插件实现，不是要求每一个内部类都再抽象一个接口。

## 3. 扩展点清单

接口定义统一位于 `src/extensions/contracts.ts`，由 `src/public.ts` 导出。每个扩展实现必须是类实例；仅有同名字段的普通对象不能注册。

| 接口 | 职责与注册 | 内核实际调用点 | 当前实现 | 缺省 / 禁用行为 | 违反契约的处理 |
|---|---|---|---|---|---|
| ShapeProvider | name、svgTag、可选 svgKind；create、read；registerShape | `src/domain/ShapeFactory.ts:create/read/check`；`src/infrastructure/SvgCodec.ts:decode` | BuiltinShapeProvider 的六个实例；测试 PanelProvider | 默认六种图形；未注册类型报 unknown shape type；未识别 data-kind 由通用 g provider 降级 | 注册检查方法、名称与 SVG reader 唯一性；返回值须为 Shape 且 id 一致；validate 失败拒绝创建或整个读取 |
| Command | name、syntax、requiresDocument、execute；registerCommand | `src/cli/Cli.ts:execute`；`src/application/Runtime.ts:help` | 19 个 BuiltinCommand；测试 PingCommand | 未注册报 `error: unknown command: <name>`；help 仅列已注册命令 | 元数据/方法不合法则拒绝注册；执行抛错转换为 error；非字符串或异步结果报 invalid command result |
| TreeDecorator | decorate；可选 onEvent；registerDecorator | `src/application/Runtime.ts:tree/notify`；`src/cli/TreeFormatter.ts:tree` 只接收后缀回调 | 测试 PanelMarker；业务标签由组员接入 | 无标签时输出与 final 相同；根行 shape 为 undefined | 非单行字符串或抛错时跳过该标签、记录 `error: decorator failed: <name> (<reason>)`，其他标签继续；事件异常不撤销已成功的编辑 |
| AttributeHandler | name、handles、apply；registerAttribute | `src/application/Runtime.ts:setAttribute`；`src/application/EditCommand.ts:execute` | 测试 PairFill；业务 box 处理器由组员接入 | 无命中时走 Shape.set 原白名单；普通 rect 的 label 仍报 unknown attribute | 多命中报 ambiguous attribute handler；非布尔 handles、异步处理、apply 抛错均拒绝；失败不回退，文档及历史不变 |

`test/fixtures/probe-plugin/` 是带 package.json / contributes 的独立示例插件，覆盖全部四个扩展点。它不默认启用，不等同于最终作业要求的 stats、dir、box、modified-star。

## 4. 插件注册及宿主装配

### 当前代码装配

`src/host/createApp.ts:createApp` 创建 Registry，将内置插件实例与各包 package.json 中的 contributes 交给 `Registry.load`，再创建 ShapeFactory、SvgCodec、Runtime、Cli。调用 `createApp({builtins:false})` 可得到空框架；它仍可启动和处理输入，但没有任何已注册命令。

所有新增插件应在使用 CLI 前完成注册。运行期间动态卸载、替换插件和追溯历史事件不在本阶段协议内。

```ts
const app = createApp();
const result = app.registry.load(new MyPlugin(), manifest, options);
if (!result.ok) console.error(result.error);
// 此后使用 app.cli.execute(...)，或把 app.cli 交给 REPL。
```

### 配置装配的接续边界

动态加载器由第 3 项负责人实现，位于宿主侧，最后调用同一个 `registry.load(instance, manifest, options)`，不能另建直接写注册表的路径。Registry 不解析模块名，不读取插件配置，不做具体插件名称映射。

目标配置格式按任务书：

```json
{
  "plugins": [
    { "module": "./src/plugins/my-plugin", "options": { "mode": "demo" } },
    { "module": "@svgframe/another-plugin", "enabled": false }
  ]
}
```

**此格式是后续加载器的接口约定，当前 CLI 尚未实现 --config。** 相对路径以配置文件目录为基准；enabled=false 完全跳过；按数组顺序加载；options 原样传入 activate。

| 失败 | 当前负责层 |
|---|---|
| 顶层模块找不到、没有默认导出、模块求值或依赖失败 | 待接入的宿主加载器区分并输出任务书要求的错误 |
| 配置语法或结构错误，回退默认内置能力 | 待接入的宿主加载器 |
| activate 抛错、清单不一致、重复注册、全部暂存注册回滚 | 已实现的 Registry.load |
| 继续加载后续插件、汇总启动诊断 | 宿主遍历配置；不能因某个 load 失败退出 |

Registry.load 返回 `{ok:true}` 或 `{ok:false,error}`，不自行打印。重复注册的精确错误是 `error: duplicate registration: <category>/<name>`；清单不符和激活失败格式按任务书。所有暂存项在成功校验后一次提交，既有插件不受失败影响。

## 5. ADR

### ADR-001：属性处理器使用公开目标上下文与单次编辑事务

决定：`handles({document,shape},attr)` 接收独立快照，必须是纯判断；`apply({document,shape},attr,value)` 接收事务草稿。两个方法使用同一公共领域 API，无需访问 Editor 内部字段。

多个处理器命中时直接拒绝，错误为 `ambiguous attribute handler: <id>/<attr>`，不设置隐含优先级。零命中时调用 Shape.set；命中后 apply 失败绝不回退。

一次 set 只调用一次 Runtime.edit。EditCommand 克隆原文档，执行全部子修改，调用文档 validate，再提交独立快照。只有成功后才压入 undo 栈并清空 redo。失败丢弃草稿，历史不变；undo/redo 各恢复完整快照。回调必须同步，Promise 会被拒绝。

代价：全量文档快照有时间和内存成本，适合本实验的小文档。没有宣称是大规模 SVG 编辑的增量事务实现。

证据：`test/extensions.test.ts` 的多部件撤销、部分修改后抛错、多命中、异步处理和草稿引用隔离测试。

### ADR-002：SVG 读回以 tag + data-kind 选择 provider

决定：ShapeProvider 提供 svgTag 与可选 svgKind。读取一个完整元素及其子树后，优先选择 data-kind 匹配的 provider；没有匹配时使用同 tag 的通用 provider。同一 tag/kind 组合只能注册一次。

普通 g provider 忽略 data-kind，实现未安装 box 等插件时降级为普通分组。已匹配 provider 后，如果必要子部件缺失、类型错误或 validate 失败，拒绝整个读取，不静默尝试通用 g。原文档和历史保持不变。全局重复 id 在 XML 第一遍扫描时拒绝，降级不豁免。

序列化通过 Shape.serializationEntries() 写出插件元数据，通用编解码器不识别任何业务类型名。插件 clone() 必须保持具体类型、元数据及子树。

证据：原 SVG 测试、probe round-trip、缺部件/错部件/重复 id 测试。最终 box 的 ID 规则仍由其实现遵循任务书。

### ADR-003：复合图形不变量由插件声明、事务统一校验

决定：提供公共 Container 抽象。复合图形 override validate() 约束必要子部件，override canUngroup=false 拒绝拆散。新增整棵子树时检查全部 id，而不是只检查根节点。每次编辑提交前都执行 SvgDocument.validate()，从而覆盖 delete、addto、group 等普通命令。

移走或删除必要部件后 validate 抛错，则整个命令回滚；删除整个复合图形合法。插件无需修改这些内置命令。validate 必须是纯、同步校验。clone 必须返回完整独立副本。

证据：probe 的子部件冲突、删除/移走/分组拒绝、整体删除撤销和嵌套测试。

### ADR-004：标签顺序与状态通知

决定：标签按插件成功加载顺序及插件内部 registerDecorator 顺序拼接，非空标签之间用一个空格连接；不重新排序。各标签互不感知，状态封装在实例内。

Runtime 在 init/read/resize/edit/save/undo/redo 成功后发送 onEvent，提供 before、当前 document、savedDocument 的独立快照。失败操作不发事件；read/save 更新保存快照，init 清空保存快照，resize 保留保存快照。历史屏障继续遵循 Phase 1。

建议 modified-star 采用“内容与保存快照不一致”的语义：新节点可立即标星，undo 回到保存点消失；祖先按子树内容差异传播，根包含画布尺寸差异。**业务 dirty 判定与星号状态机由标签负责人实现并测试，本次只实现所需事件和快照契约。** 选择别的任务书允许语义时，应更新最终 ADR，但无需改内核。

每个插件收到隔离快照；标签抛错仅追加诊断，不允许把已经成功提交的编辑伪装成已回滚。无标签时不改变原树输出。

证据：顺序/故障隔离测试、保存点 undo 的事件快照测试、final 字节级对照。

### ADR-005：先暂存注册，再校验清单，最后一次提交

决定：所有激活都必须经过 Registry.load。注册名在各自类别内唯一；同名不同类别合法。contributes 只允许 shapes/commands/decorators/attributes，缺省为空，比较类别与名称集合，不依赖清单数组顺序。重复清单名称属于无效清单。

插件 activate 同步执行，注册写入局部 Registry。即使插件捕获了注册冲突异常，也不能提交剩余项。清单一致后才原子合并；失败丢弃所有暂存项。激活结束后保存下来的 PluginContext 失效，防止延迟注册绕过清单校验。options 原样传递。

动态 import 可以由宿主异步执行，但 activate 与各运行扩展均为同步协议。插件是受信任进程内代码，本框架不提供 JavaScript 安全沙箱，也无法回滚 activate 自行进行的外部文件写入等副作用。

证据：各类别重名、四类别整体回滚、清单不符、异常激活、关闭后的注册、异步激活和 options 测试。

## 6. 设计模式与原则

- Command：CLI 的 Command 是命令分发协议，含只读命令；application/Command 是内部可撤销编辑协议，两者不混用。只读 stats/dir 不调用 edit，因此不进入历史。
- Composite：Shape / Container / SvgDocument 统一处理叶子和容器；具体 Group 移入内置插件。
- OCP：新增命令、图形、标签、属性处理器只注册类实例。内核按接口调用，不按业务插件名分支。
- Decorator 扩展点：TreeDecorator 为文本行提供后缀，是输出扩展钩子；没有刻意宣称它与经典“同接口包装对象”Decorator 完全等同。
- Adapter：DocumentStore 隔离 SVG 文件存取。dir 的目录访问接口及 Node 文件系统适配器由 dir 插件负责人另行实现；不要复用 SVG 文件存储接口来假装目录适配器。

## 7. 验证与收尾

详见 [VALIDATION.md](VALIDATION.md)。一键 `npm run verify`；交接说明见 [PLUGIN_GUIDE.md](PLUGIN_GUIDE.md)。

最终 p2 之前必须集成：业务插件独立测试、加载器四条失败路径及配置异常、真实 dir 适配器测试、A/B 两次插件接入提交的零内核差异证据、全部要求会话的双装配逐字节比较、脚本生成的 metrics、VSCode 证据和 dsh 成果。然后统一打 p2；不得改写 final。

## 8. AI 协作检查记录

本次 AI 基于现有源代码完成重构，运行工具检查和自动测试。以下是实际检查与修正，不代表用户已完成新一轮人工验收：

1. 区分旧的撤销 Command 与新的 CLI Command，避免把只读命令放入 undo 栈。
2. 将 SVG 读取改为完整子树交给 provider，确保复合图形能够验证必要部件。
3. 将原有“只检查新增根 id”修正为检查整棵子树，增加失败原子性测试。
4. 为属性处理器使用草稿，检查冲突与异步返回，防止失败后默认回退或部分提交。
5. 检查框架对业务实现的反向依赖，并增加静态依赖边界测试。
6. 第一阶段 7 组测试保持原断言，只调整构造入口；新增扩展与架构测试。
7. 独立运行 Git final 和当前程序，对照终端输出与 SVG 字节，不能仅凭“测试都通过”宣称兼容。
8. 为队友保留代码/配置装配共用注册入口，明确未实现的组员任务，不提前创建最终 p2。
