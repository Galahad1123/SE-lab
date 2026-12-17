import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { GitSnapshot } from './GitSnapshot.ts';

test('按 Git 两个标签比较，迁移文件分列，三组总和与增量一致', () => {
  const base = new GitSnapshot('final');
  const core = new GitSnapshot('p2-cli-core');
  const report = core.compare(base);
  for (const tag of ['final', 'p2-cli-core']) {
    const hash = execFileSync('git', ['rev-parse', 'refs/tags/' + tag + '^{commit}'], {encoding: 'utf8'}).trim();
    assert.ok(report.includes(hash));
  }
  assert.ok(report.includes('VS Code 扩展'));
  assert.match(report, /src\/domain\/Rect\.ts.*内核.*矩形/);
  assert.match(report, /src\/plugins\/builtin-shapes\/Rect\.ts.*插件.*矩形/);
  assert.doesNotMatch(report, /src\/plugins\/plugin-box|\.test\.ts|\bscripts\//);
  const rows = report.split('\n').filter(row => /^\| (内核|装配处|插件|合计) \|/.test(row));
  assert.equal(rows.length, 4);
  const counts = rows.map(row => row.split('|').slice(2, -1).map(Number));
  const [kernel, host, plugins, all] = counts;
  assert.equal(plugins[0], 0);
  assert.ok(plugins[1] > 0);
  // 框架交接节点只含内置插件，子行不再计入三类合计。
  const parts = report.split('\n').filter(row => /^\| 其中：/.test(row))
    .map(row => row.split('|').slice(2, -1).map(Number));
  assert.deepEqual(parts, [plugins, Array(6).fill(0)]);
  assert.deepEqual(all, kernel.map((v, i) => v + host[i] + plugins[i]));
  for (const [oldLines, newLines, deltaLines, oldCC, newCC, deltaCC] of counts) {
    assert.equal(deltaLines, newLines - oldLines);
    assert.equal(deltaCC, newCC - oldCC);
  }
});

test('缺失的 Git 引用不能静默回退到工作区', () => {
  assert.throws(() => new GitSnapshot('refs/tags/not-a-real-tag-for-this-test'), /Git/);
});

test('冻结报告按源码和数字核对，合并后无需保留原提交对象', () => {
  const base = new GitSnapshot('final');
  const core = new GitSnapshot('p2-cli-core');
  const frozen = core.freeze(base);
  assert.ok(frozen.startsWith(`# CLI 度量 · final → 冻结提交 \`${core.commit}\``));
  assert.match(frozen, /运行源码 SHA-256 `[0-9a-f]{64}`/);
  assert.doesNotMatch(frozen, /→ (HEAD|p2)\b/);
  core.check(base, frozen);
  // 模拟压缩合并后，同一份源码来自一个在目标仓库不可解析的旧提交。
  core.check(base, frozen.replace(core.commit, '0'.repeat(40)));
  assert.throws(() => core.check(base, frozen.replace(/运行源码 SHA-256 `[0-9a-f]{64}/, '运行源码 SHA-256 `' + '0'.repeat(64))), /源码/);
  assert.throws(() => core.check(base, frozen.replace(/\| 合计 \| \d+/, '| 合计 | 99999')), /度量/);
  assert.throws(() => core.check(base, frozen.replace(base.commit, '0'.repeat(40))), /度量/);
  assert.throws(() => core.check(base, core.compare(base)), /冻结/);
});
