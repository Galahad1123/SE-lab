# CLI 验收步骤

[文档导航](../README.md#文档导航) · [架构与扩展点](README.md) · [插件开发](PLUGIN_GUIDE.md) · [源码度量](../docs/metrics/README.md)

使用 Node.js 24+ 和含 `final`、`p2-cli-core` 标签的完整 Git 克隆。以下命令从仓库根目录执行。首次安装依赖可用 `pnpm install --frozen-lockfile`。

## 常规验收

```sh
npm run verify
```

[验证入口](../package.json)依次执行 TypeScript 严格检查、自动测试和 Phase 1 兼容性回放。通过时测试无失败，最后出现 `PASS Phase 1 compatibility against final` 及其提交哈希。遇到错误可单独运行 `npm run check`、`npm test` 或 `npm run verify:compat` 定位问题。

| 检查范围 | 证据与预期 |
|---|---|
| 内核与扩展点 | [编辑器](../test/editor.test.ts)、[扩展契约](../test/extensions.test.ts)和[依赖边界](../test/architecture.test.ts)覆盖内置行为、四类扩展的注册与调用、多命中拒绝、多部件撤销和失败回滚。 |
| 新增回归 | [读取顺序](../test/svg-read-order.test.ts)核对父子节点同时非法时的首条错误及嵌套 box。[异步提供器](../test/async-provider.test.ts)核对拒绝的 Promise 不会使进程退出。[注册校验](../test/registry-contract.test.ts)拒绝空值清单和非法读取标志。[编辑反馈](../test/edit-feedback.test.ts)检查撤销时恢复对应编辑前的值。 |
| 可选插件 | [独立测试与集成会话](../src/plugins/README.md)覆盖 stats 计数、dir 的替身和真实目录、box 的结构保护与读回降级，以及星号保存点、祖先传播和标签顺序。 |
| 宿主 | [加载器测试](../src/host/PluginLoader.test.ts)区分缺模块、无默认导出、依赖或求值失败，验证异常安全诊断、整包回滚和后续加载。[模块解析测试](../src/host/PluginModule.test.ts)用相同 Node 启动参数对照原生 `import` 选择的入口。 |
| 双装配 | [回放脚本](../src/host/verify/compare.mjs)在相同初始目录下逐字节比较标准输出和生成的 SVG。禁用可选插件时对照 `final`，启用时另核对 [box 与星号](../src/host/verify/box-star.expected)及 [stats 与 dir](../src/plugins/test/commands.expected) 的预期。目录会话的日志放在被列目录之外。 |
| 历史与度量 | [接入差异测试](../src/host/verify/check-diff.test.mjs)验证改动范围和新包路径。[度量测试](../docs/metrics/)检查源码分类、复杂度、Git 快照和报告一致性。 |

[兼容性脚本](../scripts/verify-compat.mjs)从 Git 取出 `final` 的源码，分别回放[基础编辑](transcript/cli-1.txt)、[手工流程图](transcript/cli-1-flowchart.txt)和[错误恢复](transcript/cli-1-errors.txt)。前两份会话还要比较保存文件。脚本使用独立临时目录并在结束时清理，无需切换分支。

## 单独复查 box 的两次接入

常规验收使用当前代码。要验证代码装配和配置装配分别接入 box 的历史差异，先获取两个演示提交。若本地已有这两个提交，可跳过第一行。

```sh
git fetch --no-tags https://github.com/Nozomi-Kitauji/SE-lab.git refs/heads/codex/demo-box-code refs/heads/codex/demo-box-config
node src/host/verify/compare.mjs --history 406eca1 18fc627
```

脚本应确认两个提交有共同父提交。父版本能调用 stats 和 dir，创建 box 时报告未知类型。两份演示分别只改组合根或根配置来接入同一个包，并各自使用历史入口回放流程图。输出应与当时的预期一致，生成的 SVG 也应完全相同。文件边界及配套变更见[双装配验证说明](../src/host/verify/README.md)。

## 核对冻结报告

- 开发中用 `node docs/metrics/report.ts HEAD` 查看已提交的 CLI 源码相对 `final` 的增量。
- `docs/metrics/freeze.md` 提交后，用 `node docs/metrics/report.ts HEAD --check` 核对当前提交中的源码指纹、基线和度量表。仅在工作区生成文件不会影响结果。
- `p2` 标签发布后，用 `node docs/metrics/report.ts p2 --check` 核对标签内的报告和源码。缺少标签时命令会失败。

冻结和复算使用的输入、排除路径及统计方法见[度量说明](../docs/metrics/README.md)。
