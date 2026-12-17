# CLI 度量 · final → 冻结提交 `8c95283e74893cc667b81f40042e50dddd520d7e`

- 基线 `final` 对应 `1f7f940923ff811b6befe087e64e2022a00dfa15`
- 运行源码 SHA-256 `3070fdab6f054493bcdc7f685dfc59aea09c38a226655c44795dbcf6ba734421`
- 由 [report.ts](report.ts) 生成。[统计口径和复现步骤](README.md) 说明范围与限制。

| 类别 | 基线行数 | 目标行数 | 增量 | 基线 CC | 目标 CC | 增量 |
|---|---:|---:|---:|---:|---:|---:|
| 内核 | 344 | 645 | 301 | 250 | 363 | 113 |
| 装配处 | 8 | 210 | 202 | 6 | 77 | 71 |
| 插件 | 0 | 483 | 483 | 0 | 166 | 166 |
| 其中：内置插件 | 0 | 163 | 163 | 0 | 76 | 76 |
| 其中：可选插件 | 0 | 320 | 320 | 0 | 90 | 90 |
| 合计 | 352 | 1338 | 986 | 256 | 606 | 350 |

**VS Code 扩展**在独立仓库核算，不纳入 CLI 合计和增量。

## 按路径核对职责与规模

破折号表示该路径在对应提交中不存在。跨目录迁移以旧路径和新路径两行展示。

| 文件 | 类别 | 主要职责 | 基线行数 | 目标行数 | 基线 CC | 目标 CC |
|---|---|---|---:|---:|---:|---:|
| `src/application/Command.ts` | 内核 | 定义可撤销编辑协议 | 7 | 8 | 0 | 0 |
| `src/application/EditCommand.ts` | 内核 | 在草稿上执行编辑，持有前后快照 | 15 | 23 | 6 | 9 |
| `src/application/Editor.ts` | 内核 | 管理当前文档、历史栈和撤销屏障 | 16 | 17 | 12 | 14 |
| `src/application/Runtime.ts` | 内核 | 提供命令上下文，调度属性处理和文档事件 | — | 92 | — | 44 |
| `src/cli/Cli.ts` | 内核 | 解析并分发命令，final 还定义内置命令 | 52 | 29 | 54 | 11 |
| `src/cli/Tokenizer.ts` | 内核 | 拆分命令行，处理引号与注释 | 16 | 16 | 12 | 12 |
| `src/cli/TreeFormatter.ts` | 内核 | 格式化 tree 和 show | 12 | 12 | 10 | 12 |
| `src/domain/Circle.ts` | 内核 | 圆形及其几何属性 | 8 | — | 1 | — |
| `src/domain/Container.ts` | 内核 | 实现子树操作和递归变换 | — | 20 | — | 12 |
| `src/domain/EditFeedback.ts` | 内核 | 定义编辑及撤销反馈接口 | — | 5 | — | 0 |
| `src/domain/Ellipse.ts` | 内核 | 椭圆及其几何属性 | 8 | — | 1 | — |
| `src/domain/Group.ts` | 内核 | 普通分组容器 | 14 | — | 11 | — |
| `src/domain/Line.ts` | 内核 | 线段及其端点 | 8 | — | 1 | — |
| `src/domain/Rect.ts` | 内核 | 矩形及其几何属性 | 8 | — | 1 | — |
| `src/domain/Root.ts` | 内核 | 作为画布根容器持有顶层图形 | — | 6 | — | 1 |
| `src/domain/Shape.ts` | 内核 | 封装图形属性和通用几何操作 | 38 | 51 | 32 | 37 |
| `src/domain/ShapeFactory.ts` | 内核 | 从图形类型构造实例，第二阶段委托给提供者 | 27 | 37 | 9 | 21 |
| `src/domain/SvgDocument.ts` | 内核 | 维护画布、图形树、定位与结构约束 | 45 | 63 | 51 | 60 |
| `src/domain/Text.ts` | 内核 | 文本内容与位置 | 13 | — | 6 | — |
| `src/extensions/Registry.ts` | 内核 | 暂存、校验并提交扩展注册 | — | 79 | — | 83 |
| `src/extensions/contracts.ts` | 内核 | 定义扩展点与上下文接口 | — | 95 | — | 0 |
| `src/host/PluginConfig.ts` | 装配处 | 读取并校验插件配置 | — | 28 | — | 17 |
| `src/host/PluginLoader.ts` | 装配处 | 按顺序装配插件，转交统一注册入口 | — | 58 | — | 19 |
| `src/host/PluginModule.ts` | 装配处 | 解析插件模块和清单 | — | 67 | — | 19 |
| `src/host/createApp.ts` | 装配处 | 装配内置插件及 CLI 服务 | — | 31 | — | 7 |
| `src/infrastructure/SvgCodec.ts` | 内核 | 解析和序列化 SVG | 49 | 73 | 39 | 42 |
| `src/infrastructure/SvgFileStore.ts` | 内核 | 读写本地 SVG 文件 | 8 | 9 | 4 | 5 |
| `src/main.ts` | 装配处 | 启动 CLI，处理输入和提示符 | 8 | 26 | 6 | 15 |
| `src/plugins/builtin-commands/BuiltinCommand.ts` | 插件 | 封装内置命令的语法和执行入口 | — | 12 | — | 2 |
| `src/plugins/builtin-commands/BuiltinCommands.ts` | 插件 | 注册内置命令及其帮助语法 | — | 48 | — | 46 |
| `src/plugins/builtin-commands/index.ts` | 插件 | 导出 builtin-commands 插件 | — | 2 | — | 0 |
| `src/plugins/builtin-shapes/BuiltinShapeProvider.ts` | 插件 | 按参数规则创建并读回内置图形 | — | 30 | — | 16 |
| `src/plugins/builtin-shapes/BuiltinShapes.ts` | 插件 | 注册六种内置图形提供者 | — | 19 | — | 1 |
| `src/plugins/builtin-shapes/Circle.ts` | 插件 | 圆形及其几何属性 | — | 8 | — | 1 |
| `src/plugins/builtin-shapes/Ellipse.ts` | 插件 | 椭圆及其几何属性 | — | 8 | — | 1 |
| `src/plugins/builtin-shapes/Group.ts` | 插件 | 普通分组容器 | — | 5 | — | 1 |
| `src/plugins/builtin-shapes/Line.ts` | 插件 | 线段及其端点 | — | 8 | — | 1 |
| `src/plugins/builtin-shapes/Rect.ts` | 插件 | 矩形及其几何属性 | — | 8 | — | 1 |
| `src/plugins/builtin-shapes/Text.ts` | 插件 | 文本内容与位置 | — | 13 | — | 6 |
| `src/plugins/builtin-shapes/index.ts` | 插件 | 导出 builtin-shapes 插件 | — | 2 | — | 0 |
| `src/plugins/plugin-box/Box.ts` | 插件 | 封装框体和标题，检查子部件约束 | — | 69 | — | 19 |
| `src/plugins/plugin-box/BoxAttributes.ts` | 插件 | 将 fill 和 label 转交给对应子部件 | — | 17 | — | 7 |
| `src/plugins/plugin-box/BoxPlugin.ts` | 插件 | 注册框体、属性处理器和标签 | — | 12 | — | 1 |
| `src/plugins/plugin-box/BoxProvider.ts` | 插件 | 创建并读回复合图形 | — | 23 | — | 6 |
| `src/plugins/plugin-box/BoxRect.ts` | 插件 | 实现框体模板的矩形部件 | — | 9 | — | 1 |
| `src/plugins/plugin-box/BoxText.ts` | 插件 | 实现框体模板的标题部件 | — | 20 | — | 5 |
| `src/plugins/plugin-box/BoxTypeLabel.ts` | 插件 | 给框体树行追加类型标签 | — | 7 | — | 2 |
| `src/plugins/plugin-box/index.ts` | 插件 | 导出 plugin-box 插件 | — | 4 | — | 0 |
| `src/plugins/plugin-dir/DirCommand.ts` | 插件 | 校验、排序并显示目录条目 | — | 30 | — | 14 |
| `src/plugins/plugin-dir/DirPlugin.ts` | 插件 | 装配目录适配器并注册 dir | — | 9 | — | 1 |
| `src/plugins/plugin-dir/Directory.ts` | 插件 | 声明工作目录和目录项访问协议 | — | 12 | — | 0 |
| `src/plugins/plugin-dir/NodeDirectory.ts` | 插件 | 适配 Node 目录读取接口 | — | 13 | — | 3 |
| `src/plugins/plugin-dir/index.ts` | 插件 | 导出 plugin-dir 插件 | — | 2 | — | 0 |
| `src/plugins/plugin-modified-star/ModifiedStar.ts` | 插件 | 按保存基线计算并传播树节点变化 | — | 49 | — | 23 |
| `src/plugins/plugin-modified-star/ModifiedStarPlugin.ts` | 插件 | 注册未保存变化标签 | — | 8 | — | 1 |
| `src/plugins/plugin-modified-star/index.ts` | 插件 | 导出 plugin-modified-star 插件 | — | 2 | — | 0 |
| `src/plugins/plugin-stats/StatsCommand.ts` | 插件 | 按出现顺序统计叶子与容器 | — | 24 | — | 6 |
| `src/plugins/plugin-stats/StatsPlugin.ts` | 插件 | 注册 stats 命令 | — | 8 | — | 1 |
| `src/plugins/plugin-stats/index.ts` | 插件 | 导出 plugin-stats 插件 | — | 2 | — | 0 |
| `src/public.ts` | 内核 | 导出面向插件的公共接口 | — | 10 | — | 0 |
