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
function historicalEntry(tag, ref = 'refs/tags/' + tag) {
  const revision = git('rev-parse', '--verify', ref + '^{commit}').toString().trim();
  const files = git('ls-tree', '-rz', '--name-only', revision, '--', 'src', 'package.json')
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

// B 的配置演示在独立分支。默认回放只依赖主仓库历史。
const codeCommit = '22b74469ff50e9c69aeb67377cc36da12144c93d';
const configCommit = '108f036e384c483996ee5af7305659c57e978bf5';
if (process.argv.includes('--history')) {
  test('同父 box 演示，原代码装配与当前宿主加载原配置一致', t => {
    const exists = spawnSync('git', ['cat-file', '-e', configCommit + '^{commit}'], { cwd: root });
    assert.equal(exists.status, 0, '缺少配置演示提交 108f036，取回方式见 src/host/verify/README.md');
    assert.deepEqual(git('rev-parse', codeCommit + '^'), git('rev-parse', configCommit + '^'));
    const changed = git('diff', '--name-only', codeCommit, configCommit).toString().trim().split('\n');
    assert.deepEqual(changed, ['plugins.config.json', 'src/main.ts']);
    const packages = ['stats', 'dir', 'box'].map(name => 'src/plugins/plugin-' + name);
    assert.equal(git('diff', '--name-only', configCommit, '--', ...packages).length, 0, '演示插件已有改动');

    // 原配置早于加载器。保留相对路径基准，在根目录用独占临时文件传给当前入口。
    const originalConfig = temp + '.json';
    writeFileSync(originalConfig, git('show', configCommit + ':plugins.config.json'), { flag: 'wx' });
    t.after(() => rmSync(originalConfig, { force: true }));
    const input = join(temp, 'box-history.txt');
    writeFileSync(input, git('show', codeCommit + ':src/plugins/test/box.txt'));
    const run = session(input, 'flowchart-box.svg');
    const code = run(historicalEntry('box-code', codeCommit), '--plugins');
    assert.deepEqual(code.stdout, git('show', codeCommit + ':src/plugins/test/box.expected'));
    assert.deepEqual(run(entry, '--config', originalConfig), code);
  });
}
