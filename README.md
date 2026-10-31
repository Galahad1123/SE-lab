# SVG 编辑器 · Lab1 Phase 1

TypeScript 面向对象 CLI，支持六种 SVG 图形、嵌套容器、撤销重做及 SVG 保存读回。

## 本地环境搭建（Windows / PowerShell）

项目使用独立安装的 Node.js 和工程目录内的依赖即可运行，不需要安装 Codex，也不依赖它的缓存目录。以下按 Node.js 24.x 说明；开发验证版本为 24.22.1。Node.js 直接运行本项目的 TypeScript 源码，不需要全局安装 TypeScript。

### 1. 安装 Node.js 与 npm

打开 [Node.js 官方下载页](https://nodejs.org/en/download)，选择 Node.js 24.x、Windows 及符合机器架构的 Installer（通常为 x64 的 `.msi`）。安装时保留 npm 和添加 PATH 的选项。安装完成后关闭原 PowerShell，再打开一个新窗口。

检查安装：

```powershell
node --version
npm.cmd --version
Get-Command node | Select-Object -ExpandProperty Source
```

第一条应输出 `v24.x.x`，第二条应输出 npm 版本。第三条应指向自己安装的 Node.js，例如 `C:\Program Files\nodejs\node.exe`。如果仍指向 Codex 缓存，关闭曾临时修改 PATH 的窗口，检查系统 PATH 中独立安装的 Node.js 是否优先。

这里使用 `npm.cmd`，避免 PowerShell 的脚本执行策略拦截 `npm.ps1`，无需为此修改系统执行策略。在其他终端中可使用 `npm`。

### 2. 获取项目并安装依赖

已有项目时，直接进入现有目录：

```powershell
cd C:\Users\32775\Desktop\SE
npm.cmd install
```

新机器可先安装 [Git](https://git-scm.com/downloads)，然后在自己选择的目录克隆：

```powershell
git clone https://github.com/Galahad1123/SE-lab.git
cd SE-lab
npm.cmd install
```

`npm.cmd install` 按 `package.json` 安装 SAX、项目本地 TypeScript 和类型声明到 `node_modules/`，需要连接 npm registry。该目录不提交 Git，也不要从 Codex 缓存复制依赖。

若已安装 pnpm，也可使用 `pnpm install --frozen-lockfile`，利用仓库的 `pnpm-lock.yaml` 固定依赖版本，然后运行 `pnpm cli`、`pnpm test` 和 `pnpm check`。同一工作目录选用一种包管理器。

### 3. 启动与检查

```powershell
npm.cmd run cli
```

看到 `svg>` 即启动成功。试运行：

```text
init 800 600
create rect r1 10 20 100 50 red
move r1 30 0
tree
undo
tree
save demo.svg
```

第一次 tree 的 x 应为 40，撤销后应为 10。保存后用浏览器打开项目目录下的 `demo.svg`，应看到红色矩形。每次修改需要再次保存并刷新对应页面。`save` 会建立历史屏障，测试撤销应放在保存之前。

退出 CLI 后，执行质量检查：

```powershell
npm.cmd test
npm.cmd run check
```

自动测试应报告 7 组通过；类型检查成功时没有错误输出。安装依赖后也可直接 `node src/main.ts` 启动。

### 常见环境问题

| 现象 | 处理 |
|---|---|
| 无法识别 node | 确认已独立安装 Node.js，重新打开终端，检查 PATH |
| npm.ps1 因执行策略被阻止 | 使用 `npm.cmd` 执行相同命令 |
| 无法找到 sax | 在含 package.json 的工程根目录重新执行 `npm.cmd install` |
| 不能直接运行 .ts 或出现类型语法错误 | 检查 `node --version`，使用本项目验证的 Node.js 24.x |
| 安装依赖时网络失败 | 检查网络、代理及 npm registry 的访问，再重试安装 |
| 浏览器图像未变化 | 确认 CLI 已保存，打开的是同一个 SVG 文件，并刷新页面 |

## 使用与演示

在 CLI 中输入 `help` 查看完整语法。交互提示符为 `svg>`，用 Ctrl+C / 输入结束符退出。
输入重定向时省略提示符，便于回放和比对输出。

PowerShell 演示：

```powershell
Get-Content -Encoding utf8 examples/flowchart.commands | node src/main.ts
Start-Process examples/flowchart.svg
```

运行演示会生成 `examples/flowchart.svg`，可在浏览器打开。
完整架构方案、过程记录、自查和质量保证见 [doc/README.md](doc/README.md)。

环境安装依据：[Node.js 官方下载页](https://nodejs.org/en/download)、[npm 官方安装说明](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/)。此前使用 Codex 内置 Node 的绝对路径是特定机器的临时排查方法，不是标准部署步骤。上述独立安装流程已补入文档，但尚未在这台机器上实际安装并重新验收。

## 阶段边界

支持 `rect / circle / ellipse / line / text / g`。`box` 按题目要求报未知图形类型。
导入支持该六种元素和题目规定的属性；非空 `data-kind` 在 g 上降级为普通组。
不支持 path、CSS、transform、单位字符串（如 10px）、不同于画布尺寸的 viewBox 等扩展 SVG；会报错并保留原文档，避免静默丢失效果。XML 注释和声明可读。
移动与缩放直接修改几何坐标；不生成 transform。

## 提交状态

已按模型、命令与 IO、测试与文档分步提交，并在验证通过后创建 `final` 标签。
远程仓库为 https://github.com/Galahad1123/SE-lab.git 。课程截止时间未提供，无法确认是否满足时间要求。
本地提交使用 `Lab Developer <lab@local>` 标记，不冒用个人身份。
