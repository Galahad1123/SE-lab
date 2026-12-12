import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../../..');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const paths = (...args) => git(...args).split('\0').filter(Boolean);

function check(mode, ref, ...packages) {
  assert.ok(['A', 'B'].includes(mode) && ref && packages.length,
    '用法: node src/host/verify/check-diff.mjs A|B <commit|--cached> <新插件目录名> [...]');
  const staged = ref === '--cached';
  const commit = staged ? 'HEAD' : git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim();
  const parent = staged ? 'HEAD' : commit + '^';
  const before = paths('ls-tree', '-rz', '--name-only', parent);
  const after = staged ? paths('ls-files', '-z', '--cached') : paths('ls-tree', '-rz', '--name-only', commit);

  // 本仓库的内核分布在多个目录。两边都必须实际存在，防止拼错路径得到空 diff。
  for (const dir of ['application', 'cli', 'domain', 'extensions', 'infrastructure', 'host',
    'plugins/builtin-shapes', 'plugins/builtin-commands']) {
    const prefix = 'src/' + dir + '/';
    assert.ok([before, after].every(tree => tree.some(path => path.startsWith(prefix))), '缺少目录 ' + prefix);
  }
  const exclude = packages.map(name => {
    assert.match(name, /^[\w-][\w.-]*$/, '请提供 src/plugins 下的单层目录名');
    const path = 'src/plugins/' + name;
    assert.ok(!before.some(file => file.startsWith(path + '/')), '不能排除既有插件 ' + path);
    assert.ok(after.includes(path + '/package.json'), '未找到新插件清单 ' + path);
    return ':(exclude)' + path;
  });

  const target = mode === 'A' ? 'src/main.ts' : 'plugins.config.json';
  const range = staged ? ['--cached', 'HEAD'] : [parent, commit];
  const changes = paths('diff', '--no-renames', '--name-status', '-z', ...range, '--', '.', ...exclude);
  const unexpected = [];
  const supporting = [];
  let assembled = false;
  for (let i = 0; i < changes.length; i += 2) {
    const status = changes[i], path = changes[i + 1];
    if (path === target && (status === 'M' || (mode === 'B' && status === 'A'))) {
      assembled = true;
    } else if (/^(doc\/|docs\/|test\/|src\/plugins\/test\/|src\/plugins\/README\.md$|[^/]+\.md$)/.test(path)
      || ['package.json', 'package-lock.json', 'pnpm-lock.yaml'].includes(path)) {
      supporting.push(status + ' ' + path);
    } else {
      unexpected.push(status + ' ' + path);
    }
  }
  assert.ok(assembled, '没有按方式 ' + mode + ' 接入 ' + target);
  assert.equal(unexpected.length, 0, '发现额外改动\n' + unexpected.join('\n'));
  console.log('PASS', ref, mode, target, '排除新增包', packages.join(', '), '后内核和既有插件无改动');
  for (const file of supporting) console.log('  需说明并人工核对', file);
}

try {
  check(...process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
