# CLI 历史度量

[框架交接报告](p2-cli-core.md) 从 Git 标签 `final` 和 `p2-cli-core` 回算。它记录框架已具备四个扩展点的阶段。对照同一份报告中的 `Cli.ts`、`Runtime.ts`、`Registry.ts` 和 `builtin-commands/index.ts` 可见，命令的参数规则和执行逻辑已从 CLI 移出，运行时和注册表承担了扩展调用与事务校验。总量增长既包含新增功能，也包含拆分后新增的函数和回调。

## 复现

在仓库根目录使用 Node.js 24+、Git 和项目已安装的 TypeScript。需要本地存在所选提交及其历史标签。脚本只读 Git 对象，无须切换分支或联网。

```sh
node docs/metrics/report.ts p2-cli-core --write
node docs/metrics/report.ts HEAD
node --test docs/metrics/*.test.ts
npx --no-install tsc -p docs/metrics
```

默认向标准输出写 Markdown。加 `--write` 会以 UTF-8 写入本目录的 `<目标>.md`，覆盖同名报告。目标可以是 `p2-cli-core`、`HEAD`、`p2` 或 7 至 40 位小写提交哈希。使用 `HEAD` 时仅统计已提交的代码，复核旧报告时使用其中的完整目标哈希。

发布前可在最后一次 CLI 代码提交后运行 `node docs/metrics/report.ts HEAD --write` 保存收尾快照。发布后运行以下命令做最终验收。它默认比较 `final` 与 `p2`，缺少标签会明确失败，不会改用当前分支或自行创建标签。

```sh
node docs/metrics/report.ts p2 --write
```

若代码冻结后的改动只涉及文档，收尾快照和发布报告的统计表应相同。可用 `git diff <快照对应的提交哈希> p2 -- src` 核对运行代码是否改变。

## 范围与算法

[GitSnapshot.ts](GitSnapshot.ts) 先将引用解析为完整提交哈希，再用 `git ls-tree` 枚举文件、`git show` 读出原始内容。职责文字按模块维护，路径、行数、圈复杂度（CC）和差值均由脚本生成。新文件没有专门说明时会显示类别和模块名，收尾时应核对职责文字。

| 归属 | 统计范围 |
|---|---|
| 内核 | `src/` 下其余 CLI 源码，包括领域、应用、输入与展示、文件读写、扩展契约和公开接口。第一阶段具体图形仍属于内核。 |
| 装配处 | `src/main.ts` 与 `src/host/` 中的运行代码。 |
| 插件 | `src/plugins/` 中的内置和可选插件实现。 |
| VS Code 扩展 | 独立仓库、单独核算，文件和指标均不并入 CLI。 |

[SourceMetrics.ts](SourceMetrics.ts) 筛选 TypeScript 和 JavaScript 源文件。排除声明文件、测试和夹具、验证脚本（含 `src/host/verify/`）、依赖、构建和覆盖率目录。JSON 配置和包清单属于元数据，不参与源码统计。

- 物理行数包括空行、注释和类型声明。空文件为零行，末行有无终止换行符结果相同。代码紧凑程度会影响行数。
- CC 使用 TypeScript 语法树。每个带实现的函数、方法、构造器、存取器或箭头函数计一个入口，包含顶层变量、表达式、条件、循环、try 或 switch 语句的模块另计一个初始化入口。接口、类型和抽象方法不产生入口。
- 每个 `if`、循环、三元表达式、`catch`、非默认 `case`、短路运算（含逻辑赋值）、参数或解构默认值、可选链的每个 `?.` 各加一。字符串和注释中的关键字不计。无条件的 `else`、`default` 和 `finally` 不加分。
- 分类和总计均为文件指标之和。增量等于目标值减基线值，跨目录迁移按两个时期各自的路径归类。总 CC 受函数数量影响，不代表某个函数的最大复杂度。

## 校验记录

按分组过滤、行数与分支识别、Git 快照和命令行输出分别建立失败断言，再实现并运行。复查时发现可选链节点可能是非空断言，改为仅统计实际含有 `?.` 的节点。另用 `git grep -c '^' final -- 'src/*.ts'` 和同样的 `p2-cli-core` 命令独立核对两次行数总和。这两个历史版本的 `src/` 中均无测试文件，后续版本需要按上表过滤。

## C 分支集成快照

[当前集成报告](HEAD.md) 的目标固定为 `12fa378`。与框架交接版相比，内核的行数和复杂度均保持不变。新增的运行代码集中在组合根、宿主加载器和四个可选插件；[装配与清单 ADR](../../src/host/README.md) 说明加载时机，[回放记录与命令](../../src/host/verify/README.md) 给出兼容性检查办法。此处的 HEAD 指生成报告时的提交，团队发布后应另用 p2 生成正式报告。
