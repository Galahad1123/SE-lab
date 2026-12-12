# 插件与加载器交接指南

## 稳定入口

运行：`src/main.ts`。宿主：`src/host/createApp.ts:createApp`。插件 SDK：`src/public.ts`。详细接口：`src/extensions/contracts.ts`。

插件放在独立目录，例如 `src/plugins/plugin-stats/`，含 package.json 与默认导出的类。其他插件不得导入 builtin-commands；SDK 不导出具体 Rect/Group 类，避免业务插件相互耦合。可使用公开 Shape/Container 派生自己的具体类，或在命令执行时通过 context.shapes.create 创建已装配图形。

## 最小命令插件

`src/plugins/plugin-hello/index.ts`：

```ts
import type { Command, CommandContext, Plugin, PluginContext } from '../../public.ts';

class HelloCommand implements Command {
  readonly name = 'hello';
  readonly syntax = 'hello';
  readonly requiresDocument = false;
  execute(args: readonly string[], _context: CommandContext): string {
    if (args.length) throw new Error('hello takes no arguments');
    return 'hello';
  }
}
export default class HelloPlugin implements Plugin {
  activate(context: PluginContext, _options?: unknown): void {
    context.registerCommand(new HelloCommand());
  }
}
```

同目录 package.json：

```json
{
  "name": "@svgframe/plugin-hello",
  "type": "module",
  "main": "./index.ts",
  "contributes": { "commands": ["hello"] }
}
```

在组合根导入默认类与清单，创建实例后调用 registry.load。配置加载器也要调用这个函数；不得直接调用 activate 绕过事务。默认导出约定为插件类，加载器可支持默认导出实例，但须明确识别和校验，不能硬编码插件名。

## 各组员所需接口

| 任务 | 使用方式 | 注意事项 |
|---|---|---|
| stats | Command.requiresDocument=true；context.document；Container 类型；深度优先遍历 children | document 是快照；空容器仍是 Container，不能按 children.length 判断是否叶子；不调用 edit |
| dir | Command.requiresDocument=false；将自己的目录访问接口注入命令构造器 | 不访问 context.document，不调用 edit/replace/saved；cwd 从目录适配器取得；可用测试替身 |
| box 创建 | ShapeProvider.create；继承 Container；返回完整子树 | 使用 id-rect/id-label，clone 保留具体类型；内核负责全局新增 id 检查 |
| box 读回 | svgTag='g'，svgKind='box'；read(element) | children 已解析；检查必需部件 id 和类型；错误抛出则整次 read 失败 |
| box 序列化 | override serializationEntries() | 追加 ['data-kind','box']；clone 保留语义 |
| box 结构保护 | override validate()、canUngroup=false | validate 检查必要部件；普通 delete/addto/group 后自动检查并回滚 |
| box 属性 | AttributeHandler.handles/apply，命中 box 的 fill 或 label | apply 通过 document.find 或 shape.children 修改草稿；不得再调用 edit；一次 set 已是一次事务 |
| (box) 标签 | TreeDecorator.decorate(row) | 返回 '(box)' 或空串；不要把类型标签写进 summary，才能独立禁用 |
| modified-star | TreeDecorator.onEvent；row.savedDocument；实例字段 | 所有状态放实例；装配后再开始会话；新建/祖先传播语义写进最终 ADR |
| 加载器 | registry.load(instance,manifest,options) | 动态模块解析在 host；返回错误后继续下一个插件；默认内置先装配 |

API 不返回 Editor 或 undo/redo 数组。修改必须用 context.edit 或已有 context.setAttribute。禁止通过导入内部 Runtime/Editor 绕过公开契约。

## 一次属性修改的调用过程

```text
set 命令
  → context.setAttribute(id, attr, value, message)
  → 查询所有 handlers（每次 handles 都有独立快照）
  → 零命中：Shape.set；一命中：handler.apply；多命中：报错
  → 一个 EditCommand 草稿，完成所有子部件修改
  → 全局 ID 与各图形 validate
  → 成功提交一次历史；失败丢弃全部草稿
```

处理器不需要自己实现 undo/redo。不得吞掉异常来掩盖未完成修改。

## 标签事件

| kind | 触发时机 | savedDocument |
|---|---|---|
| init | 新文档成功替换 | undefined |
| read | 成功读取并替换 | 读取后的快照 |
| save | 文件写入成功后 | 刚保存的快照 |
| resize | canvas 修改成功 | 保持上次保存快照 |
| edit / undo / redo | 状态成功变更 | 保持上次保存快照 |

事件与行上下文的文档都是独立副本。onEvent 不应抛错；抛错时输出诊断并继续，不回滚已经成功的命令。没有运行时卸载协议。每次创建宿主使用新的插件实例，避免跨会话共享状态。

## 加载器负责人接入顺序

1. 调用 createApp() 得到默认内置能力。
2. 根据代码装配列表或配置解析模块、清单与 options；为类创建实例。
3. 调用 app.registry.load(instance, manifest, options)，失败时输出 result.error 并继续。
4. 所有插件装配结束后，将 app.cli 交给 REPL 或会话运行器。
5. 增加 --config 参数解析。现有 main 的 REPL 应复用，不改变默认输出。
6. 验证两种方式的插件集合、加载顺序、options、初始文件和工作目录一致。
7. 保留本次框架提交，再用独立接入提交证明新增插件不改内核或既有插件。

Registry 已测试激活异常、清单不符、重复注册与回滚；模块找不到、无默认导出、模块依赖/求值失败、非法配置仍由加载器测试。完整双装配脚本是新的组员交付，不能将 verify:compat 当成双装配验收。

## 运行现有示例

```powershell
npm.cmd run demo:extensions
node --test test/extensions.test.ts
```

示例目录 `test/fixtures/probe-plugin/` 只导入 SDK，可用于参考四扩展点类实现。它故意使用 probe-panel/pair-fill 名称，避免与真实 box、标签插件冲突。

## Git 与最终发布

在同一个远程仓库协作；在框架提交之上各开分支。新增插件应主要新增自身目录，装配改动留给顶层组合根或配置。完成集成后由统一负责人整理文档和创建 p2。

不要提前移动 final 或用当前核心交接状态标记全组 p2。最终 metrics 从 Git final/p2 生成；本次新增文件不能只留在本地，否则其他组员无法复用。
