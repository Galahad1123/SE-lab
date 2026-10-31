# SVG 编辑器 · Lab1 Phase 1

TypeScript 面向对象 CLI，支持六种 SVG 图形、嵌套容器、撤销重做及 SVG 保存读回。

## 运行

需要 Node.js 24+。在工程根目录执行：

```sh
npm install
npm run cli
npm test
npm run check
```

也可使用 `pnpm install`、`pnpm cli`、`pnpm test`、`pnpm check`；仓库包含 pnpm 锁文件。
本次环境没有 npm 命令，实际使用了预装 pnpm 和 Node 24 完成安装与验证。
安装依赖后可直接 `node src/main.ts` 启动。

在 CLI 中输入 `help` 查看完整语法。交互提示符为 `svg>`，用 Ctrl+C / 输入结束符退出。
输入重定向时省略提示符，便于回放和比对输出。

PowerShell 演示：

```powershell
Get-Content -Encoding utf8 examples/flowchart.commands | node src/main.ts
Start-Process examples/flowchart.svg
```

运行演示会生成 `examples/flowchart.svg`，可在浏览器打开。
完整架构方案、过程记录、自查和质量保证见 [doc/README.md](doc/README.md)。

## 阶段边界

支持 `rect / circle / ellipse / line / text / g`。`box` 按题目要求报未知图形类型。
导入支持该六种元素和题目规定的属性；非空 `data-kind` 在 g 上降级为普通组。
不支持 path、CSS、transform、单位字符串（如 10px）、不同于画布尺寸的 viewBox 等扩展 SVG；会报错并保留原文档，避免静默丢失效果。XML 注释和声明可读。
移动与缩放直接修改几何坐标；不生成 transform。

## 提交状态

已按模型、命令与 IO、测试与文档分步提交，并在验证通过后创建 `final` 标签。
远程仓库为 https://github.com/Galahad1123/SE-lab.git 。课程截止时间未提供，无法确认是否满足时间要求。
本地提交使用 `Lab Developer <lab@local>` 标记，不冒用个人身份。
