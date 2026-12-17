# Phase 2 可选插件

在仓库根目录使用 Node.js 24+。运行 `node src/main.ts` 只启用内置命令和图形。运行 `node src/main.ts --plugins` 使用代码装配，运行 `node src/main.ts --config plugins.config.json` 使用配置装配。[组合根](../main.ts) 和[示例配置](../../plugins.config.json) 按下表顺序启用所有可选插件，采用默认选项。

| 模块 | 注册项 | 行为 |
|---|---|---|
| `./src/plugins/plugin-stats` | [stats](plugin-stats/StatsCommand.ts) 命令 | 按当前子节点顺序深度优先遍历，按首次出现顺序统计叶子。空容器计入 `containers`，根不计，`box` 内部叶子照常计数 |
| `./src/plugins/plugin-dir` | [dir](plugin-dir/DirCommand.ts) 命令 | 无需文档，只列进程当前工作目录的直接子项 |
| `./src/plugins/plugin-box` | [box](plugin-box/BoxProvider.ts) 图形、[box-attributes](plugin-box/BoxAttributes.ts) 属性处理器、[box-type-label](plugin-box/BoxTypeLabel.ts) 标签 | 在同一包中提供[部件模板、读回和结构保护](plugin-box/README.md) |
| `./src/plugins/plugin-modified-star` | [modified-star](plugin-modified-star/ModifiedStar.ts) 标签 | 对相对保存基线有变化的行追加星号 |

各包的 `index.ts` 只转出插件类和原有的公开实现。两种方式都由[宿主](../host/README.md) 将实例、清单和选项交给同一个 `Registry.load`。配置中移除某项或设置 `"enabled": false` 可单独关闭该插件。未加载的命令不会列在 `help` 中，执行时会报告 `error: unknown command: <name>`。

## 验证

按宿主说明安装依赖后，在带 `final` 和 `p2-cli-core` 标签的完整克隆中执行 `npm run verify`。此命令已包含各包的独立测试、[跨包集成测试](test/commands.test.mjs)、当前宿主的双装配回放和 Phase 1 兼容性检查。

- [命令会话](test/commands.txt) 在固定临时目录运行，目录中仅含 `docs`、`plugins` 两个空目录和 `.dot`、`demo.svg` 两个空文件。命令、[预期输出](test/commands.expected) 和日志均在目录外。
- [流程图会话](test/box.txt) 在临时目录写入 `flowchart-box.svg`。当前插件集成测试用 [box.expected](test/box.expected) 验证未启用星号时的输出，完整装配用 [box-star.expected](../host/verify/box-star.expected) 验证两个标签并存。
- 两个独立演示分支分别展示只改组合根、只改配置时如何接入 `box`。[历史回放说明](../host/verify/README.md) 给出取回命令、共同父提交及两份差异的核对方法。历史回放使用演示提交当时的入口和回显。

## dir 的适配器

| 角色 | 代码 | 职责 |
|---|---|---|
| 客户端 | [DirCommand](plugin-dir/DirCommand.ts) | 校验零参数，过滤 `.` 和 `..`，排序、格式化并统一错误信息 |
| 目标接口 | [Directory、DirectoryEntry](plugin-dir/Directory.ts) | 提供 `cwd()` 和 `list(path)`，条目只暴露名称与是否为目录 |
| 适配器 | [NodeDirectory](plugin-dir/NodeDirectory.ts) | 查询工作目录，把 `Dirent` 转成 `DirectoryEntry` |
| 被适配者 | Node 的 `process.cwd` 和 `fs.readdirSync` | 提供平台相关路径和目录项 |

[DirPlugin](plugin-dir/DirPlugin.ts) 在激活时注入 `NodeDirectory`。[独立测试](plugin-dir/dir.test.ts) 既用替身模拟无序条目和读取失败，也用真实临时目录核对适配器。命令不调用编辑、保存或切换目录的接口。`read` 和 `save` 不改变它查询的目录。

目录在前，文件在后，两组各按 UTF-16 码元升序排列，保留隐藏项。`[DIR]` 和 `[FILE]` 后均用两个空格连接名称。符号链接和特殊文件列为 `[FILE]`，不追踪目标。无法获取工作目录时用 `.` 表示当前目录。读取失败时报告 `error: cannot read directory: <path>`，后续命令仍可执行。

## ADR · 保存基线与星号传播

1. 每个 [ModifiedStar](plugin-modified-star/ModifiedStar.ts) 实例保存一份基线和一组当前有变化的行。`init` 以新空画布为基线，`read` 和 `save` 成功才更新基线。新节点立即标星。编辑、`undo`、`redo` 和画布调整后重新比较内容，撤销回保存点或手动改回原值都会清星。失败的命令和查询不触发变更事件。
2. 按 id 比较标签、按键排序的序列化属性、文本和有序子节点 id。根行额外比较画布尺寸。直接子项增删或重排会标记父节点，换组会标记原父和新父。未变的子节点本身保持干净。变化自底向上传播至所有祖先，折叠子树后仍可发现变化。
3. [Runtime.tree](../application/Runtime.ts) 按注册顺序用一个空格连接行尾标签。先装 `box` 再装 `modified-star`，显示为 `g#n1 (box) *`。反向装配得到 `g#n1 * (box)`，两者可分别禁用。[状态机测试](plugin-modified-star/star.test.ts) 独立于业务图形，[集成测试](test/modified-star.test.mjs) 另验保存失败、读回、标签组合和历史。

## 实现修正记录

按 §2.1 将最初的节点总数改成叶子总数，并用[重排和空组用例](plugin-stats/stats.test.ts) 验证。按 §2.2 去掉 `dir` 的可选路径参数，固定目录优先和错误格式。示例中的文件标记间距与正文不同，测试按正文断言。
