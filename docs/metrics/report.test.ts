import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';

test('从项目根目录按参数输出 Markdown，错误参数不产生误导报告', () => {
  const run = (...args: string[]) => spawnSync(process.execPath, [
    fileURLToPath(new URL('./report.ts', import.meta.url)), ...args,
  ], { encoding: 'utf8' });
  const missing = run('p2-cli-core', '--check');
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /p2-cli-core.*freeze\.md/);
  const result = run('HEAD');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^# CLI 度量 · final → HEAD/);
  assert.match(result.stdout, /src\/main\.ts/);
  const groups = result.stdout.split('\n').filter(row => /^\| (插件|其中：内置插件|其中：可选插件) \|/.test(row));
  const [all, builtin, optional] = groups.map(row => row.split('|').slice(2, -1).map(Number));
  assert.ok(builtin[1] > 0 && optional[1] > 0);
  assert.deepEqual(all, builtin.map((value, i) => value + optional[i]));
  const invalid = run('HEAD', 'another-ref');
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, '');
  assert.match(invalid.stderr, /用法/);
});
