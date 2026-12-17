# 双装配与提交差异验证

在带 `final` 和 `p2-cli-core` 标签的完整克隆中使用 Node.js 24+，先按[宿主说明](../README.md)安装依赖。在仓库根目录执行 `npm run verify` 即可完成类型检查、所有插件的独立与集成测试、当前双装配回放、接入差异检查、度量测试和 Phase 1 回归。只排查回放或差异检查时，可单独运行对应命令。

```sh
node --test src/host/verify/compare.mjs
node --test src/host/verify/check-diff.test.mjs
```

## 当前版本的双装配回放

[回放脚本](compare.mjs) 以两组启动参数运行当前工作树中的 [src/main.ts](../../main.ts)，向每个子进程写入同一份纯命令文件。每个会话各建一个临时工作目录，组内各次运行复用同一路径。标准输出与保存的 SVG 都按原始字节比较。任何非零退出、超时、标准错误、输出差异或缺失的 SVG 都会使验证失败。

| 输入 | 代码装配 | 配置装配 | 独立对照 |
|---|---|---|---|
| [§6](../../../doc/transcript/cli-1.txt)、[§6.1 A](../../../doc/transcript/cli-1-flowchart.txt)、[异常和恢复](../../../doc/transcript/cli-1-errors.txt) | 无参数 | `--config` 传入临时的 `{"plugins":[]}` | 直接从 Git 标签 `final` 提取源码并实际回放。存在 `p2-cli-core` 时附加验证交接版 |
| [§6.1 B](../../plugins/test/box.txt) | `--plugins` | `--config plugins.config.json` | [带星号的预期输出](box-star.expected)，另验 `flowchart-box.svg` 中的 `data-kind` |
| [stats 和 dir](../../plugins/test/commands.txt) | `--plugins` | `--config plugins.config.json` | [固定目录的预期输出](../../plugins/test/commands.expected) |

- 基础会话都提供 [other.svg](../../../doc/transcript/other.svg)，保存后读出 `result.svg` 和 `flowchart.svg` 的字节并清理，下一次运行恢复相同初始状态。基础对照缺少 `final` 标签时直接失败。
- 插件会话按 stats、dir、box、modified-star 的顺序启用插件，均采用默认选项。脚本检查[根配置](../../../plugins.config.json)的启用项顺序与选项，另用 `help` 核对两种装配在 `final` 的命令后依次追加 `stats`、`dir`。[box.expected](../../plugins/test/box.expected) 是当前插件集成测试中关闭星号的预期，[box-star.expected](box-star.expected) 是启用全部插件的预期。它们记录当前版本的编辑摘要。独立样本还可以发现两种方式同时漏装插件的错误。
- `dir` 工作目录仅含空目录 `docs`、`plugins` 和空文件 `.dot`、`demo.svg`，输入、预期、配置和日志均在目录外。脚本检查每次运行后目录条目与初始文件内容仍相同。
- [.gitattributes](../../../.gitattributes) 指定 `*.expected` 按 LF 检出。回放也会把旧工作树中预期样本的 CRLF 还原为 LF。实际 CLI 输出与生成文件不做换行、空格或编码转换。

## 接入前后检查

[提交自查脚本](check-diff.mjs) 接受方式、提交或 `--cached`，以及一个或多个 `src/plugins/` 下的新包目录名。提交前可先暂存相关文件，再执行 `node src/host/verify/check-diff.mjs A --cached plugin-example`。暂存检查比较 HEAD 与索引，不包含未暂存文件。传入提交时检查第一父提交到该提交的差异。

```sh
node src/host/verify/check-diff.mjs A af04bfb plugin-stats plugin-dir
node src/host/verify/check-diff.mjs A 22b7446 plugin-box
node src/host/verify/check-diff.mjs A 59c3e02 plugin-modified-star
```

## 独立回放两份 box 演示

早期的 `22b7446` 和 `108f036` 展示了两种文件差异。当时的入口尚未实现 `--config`，单独启动 `108f036` 会报 `unknown shape type: box`。补充演示保留原历史。从 `af04bfb` 建立共同父提交 `4be3960`，引入与 `d50e1b8` 相同的加载器和依赖，两个入口先只装配 stats 与 dir。以下两个子提交直接复用 B 在 `22b7446` 提交的插件、测试和样本。

| 演示分支 | 新增内容 | 改动的装配文件 |
|---|---|---|
| `codex/demo-box-code`（`406eca1`） | box 包及其测试、样本 | `src/main.ts` |
| `codex/demo-box-config`（`18fc627`） | 同一份 box 包及其测试、样本 | `plugins.config.json` |

常规验收无需演示分支。要复验独立接入过程，可在主仓库的完整克隆中从[公开 fork](https://github.com/Nozomi-Kitauji/SE-lab) 取回两个提交，按代码版、配置版的顺序传入提交号。无需添加远程、切换分支或更改标签。

```sh
git fetch --no-tags https://github.com/Nozomi-Kitauji/SE-lab.git refs/heads/codex/demo-box-code refs/heads/codex/demo-box-config
node src/host/verify/compare.mjs --history 406eca1 18fc627
```

若已在本地或 `origin` 远程跟踪分支中保留了上表的两个分支，可直接运行 `node src/host/verify/compare.mjs --history`，优先使用本地分支。上面的按 URL 取回命令只需获取提交对象，随后请使用带提交号的写法。

`--history` 在当前版本回放之外，额外确认 A、B 两次接入有共同父提交，分别调用 `check-diff.mjs` 检查文件边界，并核对两份演示快照只相差上述两个装配文件。脚本从 Git 提取三个版本各自的源码、清单、测试样本与配置，在独立的临时目录中启动各自的历史入口。

- 父提交的 `--plugins` 和 `--config` 均须在固定目录通过 `commands.expected`，并在创建 box 时报告未知类型。
- 代码版使用自己的 `--plugins`，配置版使用自己的 `--config` 和根配置。两次读取同一份历史 `box.txt`，在同一工作目录执行。输出须与演示提交中的 `box.expected` 逐字节一致，生成的 `flowchart-box.svg` 也须逐字节相同。

历史版本未安装 `modified-star`，并保留当时的通用编辑回显，例如 `undone: box#n2 moved by (0,100)`。当前回放读取工作树中的预期样本，同一条撤销由 [Box.moveFeedback](../../plugins/plugin-box/Box.ts) 给出 `box#n2 moved back by (0,-100)`。脚本分别在历史版本和当前版本内核对两种装配的输出。

## 文件边界与配套变更

`check-diff.mjs` 先核实两边快照均有内核和内置插件，再确认被排除的目录是本次新加且包含 `package.json` 的包。Git 对不存在的路径也可能返回空差异，直接拿空输出当证据会漏掉路径拼写错误。脚本通过 `:(exclude)` 排除新包，检查剩余文件。方式 A 要求修改 `src/main.ts`，方式 B 要求新增或修改 `plugins.config.json`。其他运行文件发生变动即失败。允许的测试、文档和依赖元数据会逐项列出供人工审查。

| 提交 | 须另行说明的变更 |
|---|---|
| `af04bfb` | `src/plugins/README.md` 说明插件用法与目录适配器。测试目录内 `commands.test.mjs` 检查注册和历史，`commands-session.test.mjs` 检查真实 CLI，`commands.txt` 和 `commands.expected` 分存命令和输出 |
| `22b7446`、`108f036` 及补充演示分支 | 测试目录内 `box.test.mjs` 验证组合、撤销与持久化，`box.txt` 和 `box.expected` 分存流程图输入与当时的输出 |
| `59c3e02` | `src/plugins/README.md` 记录保存基线、祖先传播与演示步骤，`modified-star.test.mjs` 验证标签共存、历史和读写 |

以上插件接入提交均未改变根依赖与锁文件。补充演示的加载器依赖已在共同父提交 `4be3960` 引入。文件边界检查无法判断允许修改的文件里是否隐藏了额外运行逻辑，评审时仍需查看实际补丁。
