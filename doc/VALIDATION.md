# CLI 内核验证

## 环境

Windows / PowerShell，Node.js 24+。仓库安装依赖后运行。所有命令从仓库根目录执行；PowerShell 用 npm.cmd。

## 自动验证

```powershell
npm.cmd run verify
```

顺序为：

1. `npm run check`：TypeScript 严格检查，包括源代码、测试和 TypeScript 演示脚本。
2. `npm test`：原有 7 组回归 + 15 组扩展契约 + 1 组架构边界，共 23 组。
3. `npm run verify:compat`：从 Git final 读取原始程序，在相同工作目录、相同输入下运行两个版本，比较 Buffer 字节。

兼容性覆盖：

| 会话 | 内容 | 对照产物 |
|---|---|---|
| doc/transcript/cli-1.txt | Phase 1 §6，创建、分组、编辑、undo/redo、保存与读取 | stdout + result.svg |
| doc/transcript/cli-1-flowchart.txt | Phase 1 §6.1 版本 A，嵌套分组流程图与中文 | stdout + flowchart.svg |
| doc/transcript/cli-1-errors.txt | 所有命令族、无文档错误、无效输入、恢复和历史屏障 | stdout |

临时 baseline 放在仓库内的独立临时目录以复用 node_modules，结束后清理；不会切换分支，不改工作区源码，不修改 final。需要保留本地 final 标签和可执行的 Git；不需要访问远程。脚本 30 秒单进程超时，任何错误使验证失败。

本次实际验证（2026-12-12）：

- TypeScript：通过。
- 自动测试：23/23 通过。
- 三份兼容性会话：全部逐字节相同；两份生成 SVG 逐字节相同。
- 对照 final：`1f7f940923ff811b6befe087e64e2022a00dfa15`。
- 四扩展点示例：正常执行；缺少必要子部件的删除被拒绝，原树保留。
- Git diff --check：通过。

这些结果验证当前核心交接版本，不涵盖尚未集成的业务插件、配置加载器、VSCode 或 dsh。

## 手动体验四个扩展点

```powershell
npm.cmd run demo:extensions
```

检查以下可见结果：

1. 未 init 前执行 probe-ping，得到 pong。
2. 创建 probe-panel p 后，树含两个 rect 子部件，父行末尾有 (probe)。
3. set p pair-fill red 后，两个子部件同时变红。
4. 一次 undo 同时恢复两个部件，一次 redo 同时重做。
5. delete p-left 报 panel requires left and right rectangles，之后树仍然完整。

这些名字属于验证示例，不是作业最终业务命令；正常 `npm run cli` 不自动加载它们。

## 手动检查默认兼容行为

```powershell
npm.cmd run cli
```

输入：

```text
help
init 800 600
create rect r1 10 20 100 50 red
move r1 30 0
tree
undo
tree
redo
set r1 fill blue
tree
stats
dir
```

help 应列出原有命令；移动后 x=40，undo 后 x=10；redo 后可改成蓝色。树没有附加标签。当前默认未装业务插件，stats 与 dir 均为 unknown command，CLI 随后仍可继续使用。

## 故障与事务测试定位

`test/extensions.test.ts` 中包含：

- 四类扩展注册、调用和缺省行为。
- 多部件一次撤销 / 重做。
- 处理器部分修改后抛错，原文档与 redo 链保持。
- 多处理器冲突；普通属性 fallback。
- 四类别重名、清单不符、激活失败、全部暂存项回滚。
- SVG metadata round-trip、未装插件降级、非法复合结构拒绝。
- 必要子部件删除 / 移走 / 分组的原子拒绝。
- 标签顺序、异常隔离、保存点事件快照。
- 异步回调拒绝，文档快照与逃逸草稿引用隔离。

`test/architecture.test.ts` 检查内核不导入宿主/插件，插件只依赖公开 SDK 和自身模块。此静态检查是回归防线，不替代对动态加载和 OCP 演示提交的人工审查。

## 组员集成后必须补做

- stats、dir、box、modified-star 的业务验收与独立测试。
- dir 的真实目录适配器、稳定排序、空目录、错误和无历史副作用。
- 动态加载器的模块/默认导出/求值失败与非法配置。
- 代码装配和配置装配的完整会话对照，包括 box 和 stats/dir。
- Git 提交差异证明、从 Git 历史生成的 docs/metrics。
- VSCode 两项效果与异常 XML 证据、dsh 插件交付。
- 文档整合后才创建 p2 标签。
