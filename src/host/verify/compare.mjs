import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { after, before, test } from 'node:test';

const root = resolve(import.meta.dirname, '../../..');
const entry = join(root, 'src/main.ts');
const transcripts = join(root, 'doc/transcript');
const samples = join(root, 'src/plugins/test');
const config = join(root, 'plugins.config.json');
const temp = mkdtempSync(join(root, '.replay-'));
after(() => rmSync(temp, { recursive: true, force: true }));
const empty = join(temp, 'empty.json');
writeFileSync(empty, '{"plugins":[]}');

// 直接读 Git 中的源文件，复用上层 node_modules，不切换分支，也不用当前工作树冒充基线。
const git = (...args) => execFileSync('git', args, { cwd: root });
const commit = ref => git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').toString().trim();
function historicalEntry(tag, ref = 'refs/tags/' + tag) {
  const revision = commit(ref);
  const files = git('ls-tree', '-rz', '--name-only', revision, '--', 'src', 'package.json', 'plugins.config.json')
    .toString().split('\0').filter(Boolean);
  assert.ok(files.includes('src/main.ts'), tag + ' 缺少 CLI 入口');
  const dir = join(temp, tag);
  for (const file of files) {
    const path = resolve(dir, file);
    assert.ok(path.startsWith(dir + sep));
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, git('show', revision + ':' + file));
  }
  console.log(tag, revision);
  return join(dir, 'src/main.ts');
}

// 每次都在同一路径重新运行真实 CLI。只移除本次生成的 SVG，固定目录里不写日志。
function session(inputPath, output, directories = [], files = {}) {
  const input = readFileSync(inputPath);
  const cwd = mkdtempSync(join(temp, 'work-'));
  for (const name of directories) mkdirSync(join(cwd, name));
  for (const [name, bytes] of Object.entries(files)) writeFileSync(join(cwd, name), bytes);
  const initial = readdirSync(cwd, { recursive: true }).sort();
  return (...args) => {
    const cli = spawnSync(process.execPath, args, { cwd, input, timeout: 30_000 });
    if (cli.error) throw cli.error;
    assert.equal(cli.status, 0, cli.stderr.toString());
    assert.equal(cli.stderr.length, 0, cli.stderr.toString());
    const svg = output && readFileSync(join(cwd, output));
    if (output) rmSync(join(cwd, output));
    assert.deepEqual(readdirSync(cwd, { recursive: true }).sort(), initial);
    for (const [name, bytes] of Object.entries(files)) assert.deepEqual(readFileSync(join(cwd, name)), bytes);
    return { stdout: cli.stdout, svg };
  };
}

let baseline, core;
before(() => {
  baseline = historicalEntry('final');
  if (git('tag', '--list', 'p2-cli-core').length) core = historicalEntry('p2-cli-core');
});
for (const [name, output] of [['cli-1', 'result.svg'], ['cli-1-flowchart', 'flowchart.svg'], ['cli-1-errors']]) {
  test(name + ' 关闭扩展后与 final 逐字节一致', () => {
    const run = session(join(transcripts, name + '.txt'), output, [], {
      'other.svg': readFileSync(join(transcripts, 'other.svg')),
    });
    const original = run(baseline);
    if (core) assert.deepEqual(run(core), original, '内核交接版与 final 不同');
    assert.deepEqual(run(entry), original, '代码装配与 final 不同');
    assert.deepEqual(run(entry, '--config', empty), original, '空配置装配与 final 不同');
  });
}

function compareExtensions(run, file) {
  // 只还原 Git 在 Windows 检出文本样本时引入的 CRLF，实际输出和 SVG 都保留原始字节。
  const expected = Buffer.from(readFileSync(file, 'utf8').replaceAll('\r\n', '\n'));
  const code = run(entry, '--plugins');
  const configured = run(entry, '--config', config);
  assert.deepEqual(code.stdout, expected, '代码装配与预期不符');
  assert.deepEqual(configured, code, '配置装配与代码装配的输出或 SVG 不同');
  return code;
}

test('两种方式按相同顺序启用四个插件，使用默认选项', () => {
  const { plugins } = JSON.parse(readFileSync(config, 'utf8'));
  const actual = plugins.filter(p => p.enabled !== false).map(p => [resolve(root, p.module), p.options]);
  const expected = ['stats', 'dir', 'box', 'modified-star'].map(name => [
    join(root, 'src/plugins/plugin-' + name), undefined,
  ]);
  assert.deepEqual(actual, expected);

  const input = join(temp, 'help.txt');
  writeFileSync(input, 'help\n');
  const run = session(input);
  const code = run(entry, '--plugins');
  const help = Buffer.concat([run(baseline).stdout, Buffer.from('stats\ndir\n')]);
  assert.deepEqual(code.stdout, help, '代码装配的新增命令或顺序不对');
  assert.deepEqual(run(entry, '--config', config), code, '两种装配的 help 不同');
});

test('§6.1 B 流程图，比较 box 与星号并存时的输出和文件', () => {
  const run = session(join(samples, 'box.txt'), 'flowchart-box.svg');
  const { svg } = compareExtensions(run, join(import.meta.dirname, 'box-star.expected'));
  assert.match(svg.toString(), /<g id="n2" data-kind="box">/);
});

test('stats 和 dir 在同一固定目录下两种装配输出与独立样本一致', () => {
  const run = session(join(samples, 'commands.txt'), undefined, ['docs', 'plugins'], {
    '.dot': Buffer.alloc(0), 'demo.svg': Buffer.alloc(0),
  });
  compareExtensions(run, join(samples, 'commands.expected'));
});

if (process.argv.includes('--history')) {
  test('同父 box 演示，两个历史版本各自独立完成装配', () => {
    const refs = process.argv.slice(process.argv.indexOf('--history') + 1);
    if (!refs.length) {
      for (const name of ['codex/demo-box-code', 'codex/demo-box-config']) {
        refs.push(git('branch', '--list', name).length ? 'refs/heads/' + name : 'refs/remotes/origin/' + name);
      }
    }
    assert.equal(refs.length, 2, '请提供 --history 或 --history <代码版> <配置版>');
    const [codeRef, configRef] = refs.map(commit);
    const parent = commit(codeRef + '^');
    assert.equal(commit(configRef + '^'), parent, '两份演示必须来自同一个父提交');
    const changed = git('diff', '--name-only', codeRef, configRef).toString().trim().split('\n');
    assert.deepEqual(changed, ['plugins.config.json', 'src/main.ts']);
    for (const [mode, ref] of [['A', codeRef], ['B', configRef]]) {
      execFileSync(process.execPath, [join(import.meta.dirname, 'check-diff.mjs'), mode, ref, 'plugin-box'],
        { cwd: root, stdio: 'inherit' });
    }

    // 两个入口、插件、命令、预期和配置全部取自历史快照，不借用工作树的加载器。
    const a = historicalEntry('box-code', codeRef);
    const b = historicalEntry('box-config', configRef);
    const run = session(join(dirname(a), 'plugins/test/box.txt'), 'flowchart-box.svg');
    const code = run(a, '--plugins');
    assert.deepEqual(code.stdout, readFileSync(join(dirname(a), 'plugins/test/box.expected')));
    const configured = run(b, '--config', resolve(dirname(b), '../plugins.config.json'));
    assert.doesNotMatch(configured.stdout.toString(), /^error:/m);
    assert.deepEqual(configured, code, '历史装配的标准输出或 SVG 不同');

    // 接入前的宿主已经能够用两条路径加载 stats 和 dir，且尚不识别 box。
    const base = historicalEntry('box-parent', parent);
    const commands = join(dirname(base), 'plugins/test/commands');
    const checkCommands = session(commands + '.txt', undefined, ['docs', 'plugins'], {
      '.dot': Buffer.alloc(0), 'demo.svg': Buffer.alloc(0),
    });
    const probe = join(temp, 'before-box.txt');
    writeFileSync(probe, 'init\ncreate box n 0 0 160 60 "test"\n');
    const checkBox = session(probe);
    for (const args of [['--plugins'], ['--config', resolve(dirname(base), '../plugins.config.json')]]) {
      assert.deepEqual(checkCommands(base, ...args).stdout, readFileSync(commands + '.expected'));
      assert.match(checkBox(base, ...args).stdout.toString(), /^error: unknown shape type: box\b/m);
    }
  });
}
