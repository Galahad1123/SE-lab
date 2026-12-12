# Lab1 Phase 1 设计与实现说明

## 架构方案

### 模块划分

| 目录 | 职责 |
|---|---|
| src/domain | Shape 抽象、六种具体图形、ShapeFactory、SvgDocument 树及结构约束 |
| src/application | Command 抽象、EditCommand 快照命令、Editor 当前文档及撤销重做栈 |
| src/infrastructure | SvgCodec 的 XML 编解码、SvgFileStore 文件读写 |
| src/cli | 分词、命令语法分发、tree/show 展示、CLI 装配 |
| src/main.ts | readline 启动入口；终端提示符和逐行读入 |
| test | 跨模块验收、失败原子性及往返测试 |
| examples | 可回放流程图脚本及生成的 SVG |

```plantuml
@startuml
package "CLI / Composition" as CLI
package "Application" as APP
package "Domain" as DOMAIN
package "Infrastructure" as INFRA
component "Node readline" as RL
component "SAX + Node fs" as IO
RL --> CLI
CLI --> APP
CLI --> DOMAIN
CLI --> INFRA
APP --> DOMAIN
INFRA --> DOMAIN
INFRA --> IO
@enduml
```

### 设计模式的选择与落地

1. **Command（必选）**：Command 定义 execute/undo/redo 协议；EditCommand 保存操作行为及成功执行前后的文档快照，Editor 作为调用者管理两条历史栈。每条编辑命令仅产生一个历史单元。行为由 CLI 适配为闭包，但撤销、重做及执行协议封装在命令对象中。
2. **Composite**：Shape 定义 move/scale/set 等统一接口，Group 递归委派 move/scale 给孩子，叶子类只处理自己的几何属性。调用方无需按图形标签分支；delete 删除整棵子树。
3. **Factory**：ShapeFactory 集中维护类型名到具体类和参数 schema 的映射。每个具体图形一类一文件，字段封装为 private/protected，属性只能经 set 校验。
4. **Memento 思路**：深拷贝文档作为命令快照。命令先在独立副本执行，成功后才替换文档并入栈；失败时原文档和历史均不变。代价是每次编辑 O(N) 时间和空间，适合个人 lab 的小文档，未来可替换为局部逆操作。

**允许的两处名字分派，标记为待重构**：Cli 的 handlers 表按命令名分发；ShapeFactory 的 types 表按图形类型名创建。后续插件化时改为注册接口注入，第一阶段保持内置。其他操作通过多态、树结构或容器能力判断完成，无 switch(tag)。

### 依赖方向规则

- domain 仅依赖 domain，不引用终端、文件系统、SAX 或上层。
- application 仅依赖 domain 和同层命令协议；不读写文件、不格式化终端输出。
- infrastructure 依赖 domain、SAX 和 Node fs；不依赖 application/cli。
- cli 是当前阶段的适配与装配层，可以依赖以上三层；main 依赖 cli 和 readline。
- test 可依赖被测模块。禁止生产代码依赖 test。

这样内核可以用于未来 GUI 或 agent 通道。Cli 同时承担装配和语法解析，规模扩大时再提取独立装配入口和文件端口；当前没有提前引入多套无实际替代实现的接口。

### 变化点假设

| 可能变化 | 当前安排与取舍 |
|---|---|
| 新增图形、后续 box 插件 | 多态 Shape 与集中 Factory；尚未承诺“新增插件内核零修改”，插件注册和复合语义属于下一阶段 |
| GUI、agent 输入通道 | Editor/Command 不依赖 readline，CLI 独立适配 |
| SVG 更完整的外部兼容 | XML 集中在 SvgCodec；暂不支持 transform、CSS、path，明确报错，避免读回失真 |
| 更大文档和历史栈 | 当前全量深拷贝；Command 协议保留替换局部增量实现的位置，暂无历史容量上限 |
| 文件存储或云同步 | SvgFileStore 隔离文件系统；当前只有本地文件，不预建云接口 |
| 输出格式 | TreeFormatter 负责 tree/show；关键几何属性全部内联，避免依赖画布 |

## 关键语义决策

- group 从任意父级收编，按原文档深度优先顺序排列，创建的新组放在根级末尾；题目未规定跨父级组的落点，采用此明确规则。撤销恢复全部父级和顺序。
- 同时选中祖先和子孙时拒绝 group；addto 也拒绝移入自身或子孙，防止环。
- front 对应 SVG 后绘制位置（同级数组末尾），back 对应首位。
- 顶级组禁止 ungroup，遵循本作业的特别限制；嵌套组解散后原位提升孩子。
- set 只允许题目白名单；组的 fill/stroke 使用 SVG 继承语义；scale 仅缩放几何参数，不缩放 stroke-width 或未纳入白名单的字号。
- init/read/save、canvas 修改建立历史屏障；canvas 查询、tree/show/help 不修改历史。失败 IO 不清空历史。save 无参数使用 read 时记录的路径。
- 自动补 ID 先扫描全文件显式 ID，再分配，防止先出现的匿名 rect 抢占后出现的 rect1。
- XML 使用严格 SAX 解析，不使用正则伪解析；DOCTYPE 拒绝，实体由解析库处理，内容输出转义。非支持的属性报错；data-kind 在 g 上降级为普通容器。
- 成功反馈描述实际操作；undo/redo 使用 undone/redone 加原操作摘要，树和属性输出用于确认恢复状态，不逐字模拟题目示例的提示语。

## 过程记录

### 实现与 AI 自查

以下记录本次实现、复核及后续人工验收的实际过程。

1. 用户提供阶段要求并要求协助完成。AI 阅读文档，发现当前目录只有题目，没有已有代码或仓库；因此从零创建项目。
2. 从题目中区分强制项和后续目标：TypeScript/OOP、Command、Composite、全部第一阶段命令必须做；box 不实现。先建立六种图形和文档模型，保存首个 Git 提交。
3. 采用全量快照保证失败原子性。专门构造组内第二个孩子溢出的缩放测试，验证第一个孩子即使已在工作副本变化，当前文档也保持原样。
4. 复核自动 ID 分配时发现单遍生成会撞上后续显式 ID 的潜在问题，最终使用两遍 SAX 解析，测试匿名 rect 出现在 rect1 之前的情况。
5. 复核范式要求时，将文本读入和详情输出改为 Shape/Text 多态接口，避免在各模块按 text 标签分派。Group 的结构能力判断保留 instanceof，这是容器能力校验。
6. 环境没有 npm 命令。第一次依赖安装因环境权限和网络失败，先使用本机 SAX 进行功能验证，再通过允许的下载路径完成 pnpm 安装和 TypeScript 严格类型检查。
7. 增加七组自动测试，验证文件往返、中文和 XML 转义、历史屏障、循环防护、z-order、嵌套 ungroup 及错误恢复，全部通过。
8. 文档明确记录外部 SVG 兼容范围和全量快照成本；没有声称支持完整 SVG 标准。初次完成时尚未提供远程仓库；随后我提供了 GitHub 仓库地址，AI 将分步提交和 `final` 标签推送到仓库，并核对远程分支与标签指向同一提交。课程截止时间未提供，因此不对是否按期提交作判断。

### 我的本地评审与验收

完成初版后，我在本地实际启动程序，通过命令行输出和浏览器预览检查运行效果，并将遇到的问题反馈给 AI。以下记录基于本次对话中的实际操作；未把这些功能检查写成已经完成的源码架构审查。

#### 1. 发现运行说明遗漏了环境差异

我按 AI 给出的 `node src/main.ts` 在 PowerShell 中启动项目，但系统提示无法识别 `node`。这说明 AI 环境中能够运行，并不代表我的终端可以直接复用同一条命令。

我将完整错误信息反馈给 AI。AI 确认本机存在 Codex 自带的 Node.js 24，但没有加入当前 PowerShell 的命令路径，随后提供了可执行文件的绝对路径。我使用以下命令成功启动，看到 `svg>` 提示符：

```powershell
cd C:\Users\32775\Desktop\SE
& 'C:\Users\32775\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' src/main.ts
```

这次评审纠正的是启动说明的适用条件，没有修改图形编辑逻辑。该路径是当前机器的环境路径；其他机器应安装 Node.js 24+，或使用各自实际的运行环境路径。

#### 2. 用具体数值检查移动和撤销

我执行了以下命令，而不是只看程序是否启动：

```text
init 800 600
create rect r1 10 20 100 50 red
move r1 30 0
tree
undo
tree
```

第一次 `tree` 显示 `x=40 y=20 width=100 height=50 fill=red`；撤销后的 `tree` 显示 `x=10 y=20 width=100 height=50 fill=red`。实际结果符合预期：横坐标增加 30，其他属性保持原值；撤销后坐标恢复。这为创建、增量移动、树形展示及撤销提供了人工核对依据。

#### 3. 发现浏览器预览的是另一个文件

命令行结果正确，但浏览器里仍然是示例流程图中的蓝色“开始”方块和“处理数据 v2”方块。我因此反馈预览没有变化，要求 AI 解释。

经核对，我打开的是 `examples/flowchart.svg`，而本次 CLI 正在编辑的文档还没有保存到该文件。AI 说明当前画布、保存的 SVG 文件和浏览器页面之间的关系，并让我执行 `save demo.svg`，再打开下面的地址：

```text
file:///C:/Users/32775/Desktop/SE/demo.svg
```

我随后确认原因确实如此。以后查看编辑结果，需要先保存目标文件，再刷新对应的浏览器页面。这次排查确认了预览文件选择的问题，没有把它误判为 move 或 undo 的实现错误。

#### 4. 扩展检查图形组合与视觉效果

在最小用例通过后，我让 AI 提供更直观的测试命令。AI 给出了“小房子”场景，包含组内的房子与门，以及太阳、云、地面线和中文标题，并提供了整体移动、undo/redo、修改颜色和文本、缩放、删除后恢复等后续命令。

我继续进行了检查，反馈“已经进行了检查，没有问题”。这构成本次人工功能验收的结论；由于没有逐条保留后续命令的输出，这里不补写每一步的精确坐标或截图结果。最小矩形用例的具体数值证据已记录在上文。

检查过程中还明确了测试顺序：`save` 按题目要求会建立历史屏障，所以测试 undo/redo 时，应先完成编辑和撤销重做，再保存和刷新预览，不能在保存后期待撤销先前的编辑。

#### 5. 评审环境搭建是否独立、可复现

我进一步指出：把运行路径放在 Codex 缓存中不适合作为完整项目的标准使用方式，应该补充本地搭建环境的流程。AI 接受这一意见，将根目录 README 的运行部分扩充为独立环境搭建说明：从官方渠道安装 Node.js 24.x 和 npm、重新打开终端验证版本与路径、获取项目、安装工程依赖、启动 CLI、运行最小用例和质量检查，并补充 PowerShell 与预览问题的排查。

这次修订明确区分了开发工具自带的临时环境与使用者自行安装的运行环境。项目没有把 Codex 缓存路径写入源码或 package.json；历史记录中的绝对路径仅用于保留当时问题的解决过程，标准操作以[根目录 README](../README.md)为准。此次只完成了环境说明的修订，尚未实际执行独立 Node.js 安装，也不将原有自动测试结果描述为新安装环境的验收结果。

### 评审后的结论

本次人工评审发现并澄清了启动环境说明和预览文件选择两个实际使用问题，并推动补充了独立环境搭建流程；最小用例验证了移动与撤销的数值结果，后续场景检查未发现新的功能问题。人工操作与自动测试提供不同角度的依据；人工验收不等于已经覆盖所有异常输入或完整 SVG 标准。

## 一致性自查

1. **模块划分**：实际目录与上表一致。最初只有 domain，随后增加 application、infrastructure、cli 和测试，属于分步落地。main 是入口例外，不是领域自由函数集合。
2. **依赖方向**：抽查 Shape/Group/SvgDocument 仅导入 domain；Editor/EditCommand 仅引用 domain 和 application；SvgCodec/FileStore 仅引用 domain、SAX、Node fs；Cli 负责装配。未发现反向依赖。
3. **封装与多态**：几何 Map 为 protected，外部 entries 返回副本；Group.children 以只读数组暴露，结构修改经容器方法；每个具体形状独立文件。没有公共数据袋或 switch(tag)。
4. **已知待处理项**：Cli 同时装配和解析，Factory 内置类型表，EditCommand 使用快照、内存无容量上限；这些取舍已在变化点部分说明。

## 质量保证手段

执行 `node --test test/*.test.ts` 或 `npm test`；类型检查执行 `npm run check`。本次 TypeScript 5.9.3 严格模式通过，七组测试全部通过。

| 验收面 | 自动验证 |
|---|---|
| 六类型与编辑 | 创建、样式、几何、中文文本、空文本、组移动缩放 |
| 原子性 | 递归浮点溢出、非法属性和参数、重复 ID、循环引用失败后 tree 一致且 redo 保留 |
| 树结构与顺序 | 跨父级 group 的原始顺序、撤销恢复、嵌套 ungroup、front/back、整组删除恢复 |
| 历史 | 新编辑清 redo，显示跳过历史，canvas 修改与成功 IO 屏障，失败 IO 保留历史 |
| SVG 文件 | 严格 XML、重复与缺失 ID、Unicode/实体转义、序列化稳定往返、真实文件保存读取 |
| CLI | 无文档提示、help、注释、引号错误恢复 |

另有 `examples/flowchart.commands` 端到端回放，生成浏览器可打开的 SVG。我已完成上述本地命令行与浏览器预览检查，但未留存浏览器截图，也未验证任意外部 SVG 的兼容性。Git 已分步记录代码阶段，并已将分支与 `final` 标签推送至 `https://github.com/Galahad1123/SE-lab.git`。本次人工评审记录为后续补充的文档修订。
