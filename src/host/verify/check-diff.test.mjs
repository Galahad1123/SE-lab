import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';

function check(...args) {
  return spawnSync(process.execPath, [join(import.meta.dirname, 'check-diff.mjs'), ...args], { encoding: 'utf8' });
}

test('不能用打错的新插件路径证明差异为空', () => {
  const result = check('A', '22b7446', 'plugin-box-typo');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /未找到新插件清单/);
});

test('已有插件不允许作为新插件排除', () => {
  const result = check('A', '22b7446', 'plugin-box', 'plugin-dir');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /不能排除既有插件/);
});

test('拒绝把代码装配的改动作为配置装配的证明', () => {
  const result = check('B', '22b7446', 'plugin-box');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /plugins\.config\.json/);
});

test('同次新增两个包必须分别列出，额外的文件需说明', () => {
  const missing = check('A', 'af04bfb', 'plugin-stats');
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /plugin-dir\/index\.ts/);
  const both = check('A', 'af04bfb', 'plugin-stats', 'plugin-dir');
  assert.equal(both.status, 0, both.stderr);
  assert.match(both.stdout, /src\/plugins\/test\/commands\.txt/);
});

test('隔离暂存区允许方式 B 新增插件，拒绝同时修改内核', t => {
  const dir = mkdtempSync(join(tmpdir(), 'git-plugin-check-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  // 仅在私有索引中借用现有 blob 模拟路径变化，不修改工作树或用户的暂存区。
  const env = { ...process.env, GIT_INDEX_FILE: join(dir, 'index') };
  const cwd = resolve(import.meta.dirname, '../../..');
  const git = (...args) => execFileSync('git', args, { cwd, env, encoding: 'utf8' });
  const stage = (source, target) => {
    const blob = git('rev-parse', 'HEAD:' + source).trim();
    git('update-index', '--add', '--cacheinfo', '100644,' + blob + ',' + target);
  };
  const verify = () => spawnSync(process.execPath, [
    join(import.meta.dirname, 'check-diff.mjs'), 'B', '--cached', 'plugin-sample',
  ], { env, encoding: 'utf8' });
  git('read-tree', 'HEAD');
  stage('src/plugins/plugin-box/package.json', 'src/plugins/plugin-sample/package.json');
  stage('src/plugins/plugin-box/index.ts', 'src/plugins/plugin-sample/index.ts');
  stage('package.json', 'plugins.config.json');
  const clean = verify();
  assert.equal(clean.status, 0, clean.stderr);
  stage('src/domain/Container.ts', 'src/domain/Shape.ts');
  const changed = verify();
  assert.equal(changed.status, 1);
  assert.match(changed.stderr, /src\/domain\/Shape\.ts/);
});
