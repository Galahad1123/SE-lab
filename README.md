# SVG 编辑器 — Lab1 Phase 2 CLI 内核

沿用 Phase 1 的同一个仓库，在保留原命令行为与输出的基础上，将 CLI 改为插件框架。当前完成组内第 1 项：CLI 内核、四个扩展点、内置命令和六种图形插件化、CLI 文档与验证。

**当前不是全组 Phase 2 最终交付**：stats、dir、box、modified-star、配置加载器与 A/B 装配对比、度量脚本、VSCode 扩展、dsh 插件由其他负责人继续集成。保留 `final` 标签；全组验收后再打 `p2`。

本阶段交接标签为 `p2-cli-core`（2026-12-12），标记上述 CLI 内核与扩展框架的完成版本。已通过 TypeScript 检查、23 项自动测试及 3 组 Phase 1 逐字节兼容性验证。

## 环境与启动

需要独立安装的 Node.js 24+、npm 和 Git。无需安装 Codex，也不要从 Codex 缓存复制依赖。

在 PowerShell 中：

```powershell
cd C:\Users\32775\Desktop\SE
node --version
npm.cmd --version
npm.cmd install
npm.cmd run cli
```

新环境可先 `git clone https://github.com/Galahad1123/SE-lab.git`，再进入仓库目录。已安装 pnpm 时也可 `pnpm install --frozen-lockfile`、`pnpm cli`；同一工作目录选择一种包管理器。PowerShell 的 `npm.cmd` 写法可避开 `npm.ps1` 执行策略限制。

默认入口仍提供 19 条原有命令和 `rect / circle / ellipse / line / text / g`。输入 `help` 查看语法。终端有 `svg>` 提示符；重定向输入时不显示提示符。

## 一次完成验证

```powershell
npm.cmd run verify
```

依次执行 TypeScript 检查、全部测试、与 Git `final` 的逐字节兼容性比较。当前应通过 23 组测试，以及 3 份历史会话对照；后续组员新增测试后总数会增加。兼容性脚本直接从 Git 读取 `final`，不切换当前分支，不修改该标签，不需要网络。

分别验证：

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run verify:compat
npm.cmd run demo:extensions
```

最后一条用独立的契约示例插件展示四个扩展点：无文档命令、复合图形、行尾标签、多部件属性修改及整体 undo/redo。它不默认装配，也不是组员待开发的业务插件。

## 手动检查

启动 CLI 后输入：

```text
init 800 600
create rect r1 10 20 100 50 red
move r1 30 0
tree
undo
tree
redo
set r1 fill blue
tree
```

两次 `tree` 中 x 应先为 40，再恢复为 10。保存前完成 undo/redo 检查；第一阶段约定的成功文档操作仍建立历史屏障。保存 SVG 后需要刷新对应文件的预览。

默认尚未加载新业务插件，因此 `stats`、`dir` 报 unknown command，`create box ...` 报 unknown shape type；默认树没有新标签。这是当前交接基线的预期行为。

## 开发与交接

- [CLI 架构、扩展点清单与 ADR](doc/README.md)
- [插件与加载器接入指南](doc/PLUGIN_GUIDE.md)
- [验证步骤与实际结果](doc/VALIDATION.md)
- [第一阶段架构及原个人检查记录](doc/phase1.md)

插件只依赖 `src/public.ts` 导出的公开领域抽象和接口。宿主装配在 `src/host/createApp.ts`，统一注册入口为 `app.registry.load(pluginInstance, manifest, options)`。动态加载器由装配负责人在 `src/host/` 实现，不能放进内核。

当前没有 `--config` 加载功能，不能将默认启动当作配置装配验收。完整的 A/B 对比、Git 历史度量和 `p2` 收尾清单见开发文档。
