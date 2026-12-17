import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { SourceMetrics, type Counts, type Group } from './SourceMetrics.ts';

const duties: Record<string, string> = {
  Command: '定义可撤销编辑协议',
  EditCommand: '在草稿上执行编辑，持有前后快照',
  Editor: '管理当前文档、历史栈和撤销屏障',
  Runtime: '提供命令上下文，调度属性处理和文档事件',
  Cli: '解析并分发命令，final 还定义内置命令',
  Tokenizer: '拆分命令行，处理引号与注释',
  TreeFormatter: '格式化 tree 和 show',
  Shape: '封装图形属性和通用几何操作',
  ShapeFactory: '从图形类型构造实例，第二阶段委托给提供者',
  Root: '作为画布根容器持有顶层图形',
  EditFeedback: '定义编辑及撤销反馈接口',
  SvgDocument: '维护画布、图形树、定位与结构约束',
  Container: '实现子树操作和递归变换',
  Circle: '圆形及其几何属性',
  Ellipse: '椭圆及其几何属性',
  Group: '普通分组容器',
  Line: '线段及其端点',
  Rect: '矩形及其几何属性',
  Text: '文本内容与位置',
  Registry: '暂存、校验并提交扩展注册',
  contracts: '定义扩展点与上下文接口',
  public: '导出面向插件的公共接口',
  SvgCodec: '解析和序列化 SVG',
  SvgFileStore: '读写本地 SVG 文件',
  main: '启动 CLI，处理输入和提示符',
  createApp: '装配内置插件及 CLI 服务',
  PluginConfig: '读取并校验插件配置',
  PluginLoader: '按顺序装配插件，转交统一注册入口',
  PluginModule: '解析插件模块和清单',
  'builtin-commands': '注册内置命令和帮助语法',
  'builtin-shapes': '注册内置图形的创建和读回规则',
  'plugin-box': '注册复合图形、属性处理器和树标签',
  Box: '封装框体和标题，检查子部件约束',
  'plugin-dir': '注册目录查看命令',
  Directory: '声明工作目录和目录项访问协议',
  NodeDirectory: '适配 Node 目录读取接口',
  BuiltinCommand: '封装内置命令的语法和执行入口',
  BuiltinCommands: '注册内置命令及其帮助语法',
  BuiltinShapeProvider: '按参数规则创建并读回内置图形',
  BuiltinShapes: '注册六种内置图形提供者',
  BoxProvider: '创建并读回复合图形',
  BoxAttributes: '将 fill 和 label 转交给对应子部件',
  BoxTypeLabel: '给框体树行追加类型标签',
  BoxPlugin: '注册框体、属性处理器和标签',
  BoxRect: '实现框体模板的矩形部件',
  BoxText: '实现框体模板的标题部件',
  DirCommand: '校验、排序并显示目录条目',
  DirPlugin: '装配目录适配器并注册 dir',
  ModifiedStar: '按保存基线计算并传播树节点变化',
  ModifiedStarPlugin: '注册未保存变化标签',
  StatsCommand: '按出现顺序统计叶子与容器',
  StatsPlugin: '注册 stats 命令',
  'plugin-modified-star': '比较保存基线，标记变化及其祖先',
  'plugin-stats': '按出现顺序统计叶子与容器',
};

type Summary = Group | '合计' | '其中：内置插件' | '其中：可选插件';
interface Entry extends Counts { group: Group; duty: string }

export class GitSnapshot {
  private readonly files = new Map<string, Entry>();
  private readonly fingerprint: string;
  readonly commit: string;
  readonly revision: string;

  constructor(revision: string) {
    this.revision = revision;
    const ref = ['final', 'p2-cli-core', 'p2'].includes(revision) ? 'refs/tags/' + revision : revision;
    try {
      this.commit = this.git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim();
    } catch {
      throw new Error('无法解析 Git 提交或标签 ' + revision + '，请检查仓库和标签。');
    }
    // 固定到完整哈希，避免在统计期间分支前移或工作区被修改而混入其他版本。
    const hash = createHash('sha256');
    for (const entry of this.git('ls-tree', '-r', '-z', this.commit, '--', 'src').split('\0')) {
      const path = entry.slice(entry.indexOf('\t') + 1);
      const group = SourceMetrics.classify(path);
      if (!group) continue;
      // Git 树条目含文件模式、对象类型、blob 哈希和路径。排除提交信息及非运行文件。
      hash.update(entry).update('\0');
      const name = path.split('/').at(-1)!.split('.')[0];
      const key = name === 'index' ? path.split('/').at(-2)! : name;
      const source = this.git('show', this.commit + ':' + path);
      const duty = name === 'index' && !source.includes('class ')
        ? '导出 ' + key + ' 插件' : duties[key] ?? group + '模块 ' + key;
      this.files.set(path, { group, duty, ...SourceMetrics.measure(path, source) });
    }
    if (!this.files.has('src/main.ts')) throw new Error('目标提交缺少 CLI 入口 src/main.ts');
    this.fingerprint = hash.digest('hex');
  }

  private git(...args: string[]): string {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  }

  private total(group: Summary): Counts {
    const result = { lines: 0, complexity: 0 };
    for (const [path, entry] of this.files) {
      if (group === '其中：内置插件' || group === '其中：可选插件') {
        if (entry.group !== '插件') continue;
        if (path.startsWith('src/plugins/builtin-') !== (group === '其中：内置插件')) continue;
      } else if (group !== '合计' && entry.group !== group) continue;
      result.lines += entry.lines;
      result.complexity += entry.complexity;
    }
    return result;
  }

  compare(base: GitSnapshot): string {
    return this.render(base, this.revision, `- 目标 \`${this.revision}\` 对应 \`${this.commit}\``);
  }

  freeze(base: GitSnapshot): string {
    return this.render(base, `冻结提交 \`${this.commit}\``, `- 运行源码 SHA-256 \`${this.fingerprint}\``);
  }

  private frozenReport(): string {
    try {
      return this.git('show', this.commit + ':docs/metrics/freeze.md');
    } catch {
      throw new Error(this.revision + ' 缺少已提交的 docs/metrics/freeze.md');
    }
  }

  check(base: GitSnapshot, report = this.frozenReport()): void {
    // 合并可能改变提交哈希，只忽略首行中的旧提交号。基线、源码指纹和全部表格须一致。
    const heading = /^# CLI 度量 · final → 冻结提交 `[0-9a-f]{40}`\n/;
    if (!heading.test(report)) throw new Error('冻结报告缺少完整提交号');
    if (!report.includes(this.fingerprint)) throw new Error('运行源码与冻结报告不一致');
    if (report.replace(heading, '') !== this.freeze(base).replace(heading, '')) {
      throw new Error('基线或度量表与冻结报告不一致');
    }
  }

  private render(base: GitSnapshot, title: string, target: string): string {
    const summary = (['内核', '装配处', '插件', '其中：内置插件', '其中：可选插件', '合计'] as const).map(group => {
      const a = base.total(group), b = this.total(group);
      return `| ${group} | ${a.lines} | ${b.lines} | ${b.lines - a.lines} | ${a.complexity} | ${b.complexity} | ${b.complexity - a.complexity} |`;
    });
    const paths = new Set([...base.files.keys(), ...this.files.keys()]);
    const details = [...paths].sort().map(path => {
      const a = base.files.get(path), b = this.files.get(path);
      const { group, duty } = (b ?? a)!;
      return `| \`${path}\` | ${group} | ${duty} | ${a?.lines ?? '—'} | ${b?.lines ?? '—'} | ${a?.complexity ?? '—'} | ${b?.complexity ?? '—'} |`;
    });
    return [
      `# CLI 度量 · ${base.revision} → ${title}`, '',
      `- 基线 \`${base.revision}\` 对应 \`${base.commit}\``,
      target,
      '- 由 [report.ts](report.ts) 生成。[统计口径和复现步骤](README.md) 说明范围与限制。', '',
      '| 类别 | 基线行数 | 目标行数 | 增量 | 基线 CC | 目标 CC | 增量 |',
      '|---|---:|---:|---:|---:|---:|---:|', ...summary, '',
      '**VS Code 扩展**在独立仓库核算，不纳入 CLI 合计和增量。', '',
      '## 按路径核对职责与规模', '',
      '破折号表示该路径在对应提交中不存在。跨目录迁移以旧路径和新路径两行展示。', '',
      '| 文件 | 类别 | 主要职责 | 基线行数 | 目标行数 | 基线 CC | 目标 CC |',
      '|---|---|---|---:|---:|---:|---:|', ...details, '',
    ].join('\n');
  }
}
