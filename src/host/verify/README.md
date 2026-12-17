# 双装配与提交差异验证

在带历史标签的完整克隆中使用 Node.js 24 及以上版本。常规检查已并入 `npm test`，运行 `npm run verify` 会一并执行。只排查某组用例时，可以在仓库根目录单独运行下列命令。

```sh
node --test src/host/verify/compare.mjs
node --test src/host/verify/check-diff.test.mjs
```

## 同一份输入，两种装配

[回放脚本](compare.mjs) 启动真实的 `src/main.ts`，向每个子进程写入同一份纯命令文件。每个会话各建一个临时工作目录，组内各次运行复用同一路径。标准输出与保存的 SVG 都按原始字节比较。任何非零退出、超时、标准错误、输出差异或缺失的 SVG 都会使验证失败。

| 输入 | 代码装配 | 配置装配 | 独立对照 |
|---|---|---|---|
| [§6](../../../doc/transcript/cli-1.txt)、[§6.1 A](../../../doc/transcript/cli-1-flowchart.txt)、[异常和恢复](../../../doc/transcript/cli-1-errors.txt) | 无参数 | `--config` 传入临时的 `{"plugins":[]}` | 直接从 Git 标签 `final` 提取源码并实际回放。存在 `p2-cli-core` 时附加验证交接版 |
| [§6.1 B](../../plugins/test/box.txt) | `--plugins` | `--config plugins.config.json` | [带星号的预期输出](box-star.expected)，另验 `flowchart-box.svg` 中的 `data-kind` |
| [stats 和 dir](../../plugins/test/commands.txt) | `--plugins` | `--config plugins.config.json` | [固定目录的预期输出](../../plugins/test/commands.expected) |

- 前三份会话都提供 [other.svg](../../../doc/transcript/other.svg)，保存后读出 `result.svg` 和 `flowchart.svg` 的字节并清理，下一次运行恢复相同初始状态。基础对照缺少 `final` 标签时直接失败。
- 后两份会话按 stats、dir、box、modified-star 的顺序启用插件，均采用默认选项。脚本检查[根配置](../../../plugins.config.json)的启用项顺序与选项，另用 `help` 核对两种装配在 `final` 的命令后依次追加 `stats`、`dir`。原有 [box.expected](../../plugins/test/box.expected) 对应未装星号插件时的树，因此另存全插件的预期。独立样本可以发现两种方式同时漏装插件的错误。
- `dir` 工作目录仅含空目录 `docs`、`plugins` 和空文件 `.dot`、`demo.svg`，输入、预期、配置和日志均在目录外。脚本检查每次运行后目录条目与初始文件内容仍相同。
- Windows 上仅把文本样本检出时引入的 CRLF 还原为 LF。实际 CLI 输出与生成文件不做换行、空格或编码转换。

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

默认六项检查无需演示分支。显式使用 `--history` 时额外运行第七项，优先查找同名本地分支，其次查找本地已有的 `origin` 远程跟踪分支。也可依次传入代码版和配置版的两个分支名或提交号。只运行下列命令之一即可。

```sh
node src/host/verify/compare.mjs --history
node src/host/verify/compare.mjs --history 406eca1 18fc627
```

回放脚本确认两次接入有共同父提交，分别调用 `check-diff.mjs` 检查 A、B 的文件边界，核对两份演示快照只相差上述两个装配文件。它将三个版本的源码、清单、测试样本与配置从 Git 提取到各自的临时目录，分别运行各自的入口。

- 父提交的 `--plugins` 和 `--config` 均须在固定目录通过 `commands.expected`，并在创建 box 时报告未知类型。
- 代码版使用自己的 `--plugins`，配置版使用自己的 `--config` 和根配置。两次读取同一份历史 `box.txt`，在同一工作目录执行。输出须与当时的 `box.expected` 逐字节一致，生成的 `flowchart-box.svg` 也须逐字节相同。

## 文件边界与配套变更

脚本先核实两边快照均有内核和内置插件，再确认被排除的目录是本次新加且包含 `package.json` 的包。Git 对不存在的路径也可能返回空差异，直接拿空输出当证据会漏掉路径拼写错误。脚本通过 `:(exclude)` 排除新包，检查剩余文件。方式 A 要求修改 `src/main.ts`，方式 B 要求新增或修改 `plugins.config.json`。其他运行文件发生变动即失败。允许的测试、文档和依赖元数据会逐项列出供人工审查。

| 提交 | 须另行说明的变更 |
|---|---|
| `af04bfb` | `src/plugins/README.md` 说明插件用法与目录适配器。测试目录内 `commands.test.mjs` 检查注册和历史，`commands-session.test.mjs` 检查真实 CLI，`commands.txt` 和 `commands.expected` 分存命令和输出 |
| `22b7446`、`108f036` 及补充演示分支 | 测试目录内 `box.test.mjs` 验证组合、撤销与持久化，`box.txt` 和 `box.expected` 分存流程图输入与当时的输出 |
| `59c3e02` | `src/plugins/README.md` 记录保存基线、祖先传播与演示步骤，`modified-star.test.mjs` 验证标签共存、历史和读写 |

以上接入均未改变根依赖与锁文件。文件边界检查无法判断允许修改的文件里是否隐藏了额外运行逻辑，评审时仍需查看实际补丁。
