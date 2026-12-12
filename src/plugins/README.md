# Phase 2 可选插件

使用 Node.js 24+。在仓库根目录运行 `node src/main.ts --plugins` 启用代码装配。不加参数保留内置命令和图形。每个包默认导出插件类，清单和实例一起交给 `registry.load`。配置装配可按下表顺序使用相对路径。

| 模块 | 注册项 | 说明 |
|---|---|---|
| `./src/plugins/plugin-stats` | 命令 `stats` | 按文档深度优先顺序统计叶子，Map 保留类型首次出现顺序。空容器也计入 containers，根不计。 |
| `./src/plugins/plugin-dir` | 命令 `dir` | 无需文档，只列进程当前目录的直接子项。 |
| `./src/plugins/plugin-box` | 图形 box、属性 box-attributes、标签 box-type-label | [模板、读回降级和结构保护](plugin-box/README.md) |
| `./src/plugins/plugin-modified-star` | 标签 modified-star | 对未保存的内容变化标星，见下方 ADR。 |

## 测试

```sh
npm run verify
node --test "src/plugins/plugin-*/*.test.ts" "src/plugins/test/*.test.mjs"
```

第一条检查类型、原有回归和 final 兼容性。第二条执行各包的独立测试与跨包集成测试。可单独传入任意一个测试文件。集成测试放在 `src/plugins/test/`，只在测试时创建宿主，不参与插件激活。

## dir 的适配器

| 角色 | 代码 | 职责 |
|---|---|---|
| 客户端 | `plugin-dir/index.ts` 的 DirCommand | 校验零参数，过滤 . 和 ..，排序、格式化并统一错误信息。 |
| 目标接口 | `plugin-dir/Directory.ts` 的 Directory | 提供 cwd 和 list，只暴露名称与是否为目录。 |
| 适配器 | 同文件的 NodeDirectory | 每次查询获取工作目录，把 Dirent 转成 DirectoryEntry。 |
| 被适配者 | Node 的 process.cwd 和 fs.readdirSync | 提供平台相关路径和目录项。 |

DirPlugin 在激活时注入 NodeDirectory。测试替身可返回无序条目或抛错。命令不调用编辑、保存和切换目录 API。路径来自进程，与 SVG 的路径无关。目录在前，两组各按 UTF-16 码元升序排列，保留隐藏项。遵循 §2.2 正文，两种标记后都用两个空格。符号链接和特殊文件列为 [FILE]，不追踪目标。无法获得 cwd 时以 . 代表当前目录。

## 实现修正记录

按 §2.1 将最初的节点总数改成叶子总数，并用重排和空组测试验证。按 §2.2 去掉可选路径参数，固定目录优先和错误格式。示例中的文件标记间距与正文不同，测试按正文断言。

## ADR：保存基线与星号传播

1. 每个 ModifiedStar 实例保存一份基线和一组当前有变化的行。init 以新空画布为基线，read 和 save 成功才更新基线。新节点立即标星。编辑、undo、redo 和画布调整后重新比较内容，撤销回保存点或手动改回原值都会清星。失败的命令和查询不触发变更事件。
2. 按 id 比较标签、按键排序的序列化属性、文本和有序子节点 id。根行额外比较画布尺寸。直接子项增删或重排会标记父节点，换组会标记原父和新父。未变的子节点本身保持干净。自底向上将变化传播至所有祖先，折叠子树后仍可发现变化。
3. 行尾标签由宿主按注册顺序用一个空格连接。本分支先装 box，再装 modified-star，显示为 `g#n1 (box) *`。反向装配得到 `g#n1 * (box)`，两者可分别禁用。状态机测试独立于业务图形，集成测试另验保存失败、读回、标签组合和历史。

## 装配交接与复现

- `af04bfb` 是两个 box 演示的父提交。代码装配 `22b7446` 只在顶层入口增加 box 注册，配置装配 `108f036` 只在根目录新增 plugins.config.json。插件、测试和说明相同。分别运行 `git diff --name-status <提交>^ <提交>`，用 `git diff --name-status 22b7446 108f036` 对比两个快照。
- 配置演示依赖 C 的加载器。当前交接基线没有正式的 `--config` 入口。可用上表四条路径按顺序传给加载器，使用相同的默认选项。代码装配通过 `node src/main.ts --plugins` 启用。
- 命令会话 `test/commands.txt` 的固定工作目录只有 docs、plugins 两个空目录和 .dot、demo.svg 两个空文件。输入、预期输出和日志都放在该目录之外。流程图会话 `test/box.txt` 写入 flowchart-box.svg，在临时目录里运行。其 `box.expected` 对应仅启用 box 标签的演示提交，启用 modified-star 后，保存前的树还会出现星号。
- 各包的 *.test.ts 用于独立验证，test/ 下的集成测试、命令和输出样本用于验证注册、装配、历史和持久化。这些文件无需运行时加载。没有修改内核、内置插件、依赖或锁文件。
