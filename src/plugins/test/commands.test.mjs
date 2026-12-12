import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp } from '../../host/createApp.ts';
import StatsPlugin from '../plugin-stats/index.ts';
import stats from '../plugin-stats/package.json' with { type: 'json' };
import DirPlugin, { DirCommand } from '../plugin-dir/index.ts';
import dir from '../plugin-dir/package.json' with { type: 'json' };

test('commands load independently and help reflects each manifest', () => {
  for (const [plugin, manifest, name, absent] of [
    [new StatsPlugin(), stats, 'stats', 'dir'], [new DirPlugin(), dir, 'dir', 'stats'],
  ]) {
    const { registry, cli } = createApp();
    assert.equal(cli.execute(name), 'error: unknown command: ' + name);
    assert.deepEqual(registry.load(plugin, manifest), { ok: true });
    const lines = cli.execute('help').split('\n');
    assert.ok(lines.includes(name));
    assert.ok(!lines.includes(absent));
    assert.equal(cli.execute(absent), 'error: unknown command: ' + absent);
    if (name === 'stats') assert.match(cli.execute(name), /^error: no document/);
    else assert.doesNotMatch(cli.execute(name), /^error:/);
  }
});

test('successful and failed queries preserve the document and both sides of history', () => {
  const { registry, cli } = createApp();
  let fail = false;
  const command = new DirCommand({
    cwd: () => '/fixed',
    list() { if (fail) throw new Error('EACCES'); return []; },
  });
  assert.ok(registry.load({ activate(ctx) { ctx.registerCommand(command); } }, dir).ok);
  assert.ok(registry.load(new StatsPlugin(), stats).ok);
  const run = line => cli.execute(line);
  const cwd = process.cwd();
  run('init');
  run('create rect r 0 0 4 5');
  run('move r 3 4');
  run('undo');
  const tree = run('tree');
  assert.equal(run('stats'), 'rect: 1  (total 1, containers 0)');
  assert.equal(run('dir'), '(empty directory)');
  fail = true;
  assert.equal(run('dir'), 'error: cannot read directory: /fixed');
  assert.equal(run('tree'), tree);
  assert.equal(process.cwd(), cwd);
  assert.match(run('redo'), /^redone: rect#r moved/);
  assert.match(run('undo'), /^undone: rect#r moved/);
  assert.match(run('undo'), /^undone: rect#r created/);
});
