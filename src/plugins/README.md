# Phase 2 可选插件

使用 Node.js 24+。在仓库根目录运行 `node src/main.ts --plugins` 启用代码装配。不加参数保留内置命令和图形。每个包默认导出插件类，清单和实例一起交给 `registry.load`。配置装配可按下表顺序使用相对路径。

| 模块 | 注册项 | 说明 |
|---|---|---|
| `./src/plugins/plugin-stats` | 命令 `stats` | 按文档深度优先顺序统计叶子，Map 保留类型首次出现顺序。空容器也计入 containers，根不计。 |
| `./src/plugins/plugin-dir` | 命令 `dir` | 无需文档，只列进程当前目录的直接子项。 |

## 测试

```sh
npm run verify
node --test "src/plugins/plugin-*/*.test.ts" "src/plugins/test/*.test.mjs"
```

第一条检查类型、原有回归和 final 兼容性。第二条执行各包的独立测试与跨包集成测试。可单独传入任意一个测试文件。集成测试放在 `src/plugins/test/`，只在测试时创建宿主，不参与插件激活。

## dir 的适配器

| 角色 | 代码 | 职责 |
|---|---|---|
| 客户端 | `plugin-dir/index.ts` 的 DirCommand | 校验零参数，过滤 . 和 ..，排序、格式化并统一错误信息。 |
| 目标接口 | `plugin-dir/Directory.ts` 的 Directory | 提供 cwd 和 list，只暴露名称与是否为目录。 |
| 适配器 | 同文件的 NodeDirectory | 每次查询获取工作目录，把 Dirent 转成 DirectoryEntry。 |
| 被适配者 | Node 的 process.cwd 和 fs.readdirSync | 提供平台相关路径和目录项。 |

DirPlugin 在激活时注入 NodeDirectory。测试替身可返回无序条目或抛错。命令不调用编辑、保存和切换目录 API。路径来自进程，与 SVG 的路径无关。目录在前，两组各按 UTF-16 码元升序排列，保留隐藏项。遵循 §2.2 正文，两种标记后都用两个空格。符号链接和特殊文件列为 [FILE]，不追踪目标。无法获得 cwd 时以 . 代表当前目录。

## 实现修正记录

按 §2.1 将最初的节点总数改成叶子总数，并用重排和空组测试验证。按 §2.2 去掉可选路径参数，固定目录优先和错误格式。示例中的文件标记间距与正文不同，测试按正文断言。
