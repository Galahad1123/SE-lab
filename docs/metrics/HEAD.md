# CLI 度量 · final → HEAD

- 基线 `final` 对应 `1f7f940923ff811b6befe087e64e2022a00dfa15`
- 目标 `HEAD` 对应 `12fa37879d2c01ca544888cf2451acf28a144a4b`
- 由 [report.ts](report.ts) 生成。[统计口径和复现步骤](README.md) 说明范围与限制。

| 类别 | 基线行数 | 目标行数 | 增量 | 基线 CC | 目标 CC | 增量 |
|---|---:|---:|---:|---:|---:|---:|
| 内核 | 344 | 581 | 237 | 250 | 343 | 93 |
| 装配处 | 8 | 170 | 162 | 6 | 64 | 58 |
| 插件 | 0 | 414 | 414 | 0 | 161 | 161 |
| 合计 | 352 | 1165 | 813 | 256 | 568 | 312 |

**VS Code 扩展**在独立仓库核算，不纳入 CLI 合计和增量。

## 按路径核对职责与规模

破折号表示该路径在对应提交中不存在。跨目录迁移以旧路径和新路径两行展示。

| 文件 | 类别 | 主要职责 | 基线行数 | 目标行数 | 基线 CC | 目标 CC |
|---|---|---|---:|---:|---:|---:|
| `src/application/Command.ts` | 内核 | 定义可撤销编辑协议 | 7 | 7 | 0 | 0 |
| `src/application/EditCommand.ts` | 内核 | 在草稿上执行编辑，持有前后快照 | 15 | 17 | 6 | 9 |
| `src/application/Editor.ts` | 内核 | 管理当前文档、历史栈和撤销屏障 | 16 | 17 | 12 | 13 |
| `src/application/Runtime.ts` | 内核 | 提供命令上下文，调度属性处理和文档事件 | — | 92 | — | 44 |
| `src/cli/Cli.ts` | 内核 | 解析并分发命令，final 还定义内置命令 | 52 | 29 | 54 | 11 |
| `src/cli/Tokenizer.ts` | 内核 | 拆分命令行，处理引号与注释 | 16 | 16 | 12 | 12 |
| `src/cli/TreeFormatter.ts` | 内核 | 格式化 tree 和 show | 12 | 12 | 10 | 12 |
| `src/domain/Circle.ts` | 内核 | 圆形及其几何属性 | 8 | — | 1 | — |
| `src/domain/Container.ts` | 内核 | 实现子树操作和递归变换 | — | 20 | — | 12 |
| `src/domain/Ellipse.ts` | 内核 | 椭圆及其几何属性 | 8 | — | 1 | — |
| `src/domain/Group.ts` | 内核 | 普通分组容器 | 14 | — | 11 | — |
| `src/domain/Line.ts` | 内核 | 线段及其端点 | 8 | — | 1 | — |
| `src/domain/Rect.ts` | 内核 | 矩形及其几何属性 | 8 | — | 1 | — |
| `src/domain/Shape.ts` | 内核 | 封装图形属性和通用几何操作 | 38 | 42 | 32 | 34 |
| `src/domain/ShapeFactory.ts` | 内核 | 从图形类型构造实例，第二阶段委托给提供者 | 27 | 24 | 9 | 15 |
| `src/domain/SvgDocument.ts` | 内核 | 维护画布、图形树、定位与结构约束 | 45 | 65 | 51 | 61 |
| `src/domain/Text.ts` | 内核 | 文本内容与位置 | 13 | — | 6 | — |
| `src/extensions/Registry.ts` | 内核 | 暂存、校验并提交扩展注册 | — | 78 | — | 80 |
| `src/extensions/contracts.ts` | 内核 | 定义扩展点与上下文接口 | — | 89 | — | 0 |
| `src/host/PluginConfig.ts` | 装配处 | 读取并校验插件配置 | — | 28 | — | 17 |
| `src/host/PluginLoader.ts` | 装配处 | 按顺序装配插件，转交统一注册入口 | — | 50 | — | 16 |
| `src/host/PluginModule.ts` | 装配处 | 解析插件模块和清单 | — | 35 | — | 9 |
| `src/host/createApp.ts` | 装配处 | 装配内置插件及 CLI 服务 | — | 31 | — | 7 |
| `src/infrastructure/SvgCodec.ts` | 内核 | 解析和序列化 SVG | 49 | 55 | 39 | 35 |
| `src/infrastructure/SvgFileStore.ts` | 内核 | 读写本地 SVG 文件 | 8 | 9 | 4 | 5 |
| `src/main.ts` | 装配处 | 启动 CLI，处理输入和提示符 | 8 | 26 | 6 | 15 |
| `src/plugins/builtin-commands/index.ts` | 插件 | 注册内置命令和帮助语法 | — | 45 | — | 48 |
| `src/plugins/builtin-shapes/Circle.ts` | 插件 | 圆形及其几何属性 | — | 8 | — | 1 |
| `src/plugins/builtin-shapes/Ellipse.ts` | 插件 | 椭圆及其几何属性 | — | 8 | — | 1 |
| `src/plugins/builtin-shapes/Group.ts` | 插件 | 普通分组容器 | — | 5 | — | 1 |
| `src/plugins/builtin-shapes/Line.ts` | 插件 | 线段及其端点 | — | 8 | — | 1 |
| `src/plugins/builtin-shapes/Rect.ts` | 插件 | 矩形及其几何属性 | — | 8 | — | 1 |
| `src/plugins/builtin-shapes/Text.ts` | 插件 | 文本内容与位置 | — | 13 | — | 6 |
| `src/plugins/builtin-shapes/index.ts` | 插件 | 注册内置图形的创建和读回规则 | — | 45 | — | 17 |
| `src/plugins/plugin-box/Box.ts` | 插件 | 封装框体和标题，检查子部件约束 | — | 75 | — | 20 |
| `src/plugins/plugin-box/index.ts` | 插件 | 注册复合图形、属性处理器和树标签 | — | 54 | — | 16 |
| `src/plugins/plugin-dir/Directory.ts` | 插件 | 适配 Node 目录读取接口 | — | 22 | — | 3 |
| `src/plugins/plugin-dir/index.ts` | 插件 | 注册目录查看命令 | — | 36 | — | 15 |
| `src/plugins/plugin-modified-star/index.ts` | 插件 | 比较保存基线，标记变化及其祖先 | — | 57 | — | 24 |
| `src/plugins/plugin-stats/index.ts` | 插件 | 按出现顺序统计叶子与容器 | — | 30 | — | 7 |
| `src/public.ts` | 内核 | 导出面向插件的公共接口 | — | 9 | — | 0 |
