import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../../host/createApp.ts';
import BoxPlugin from '../plugin-box/index.ts';
import box from '../plugin-box/package.json' with { type: 'json' };
import ModifiedStarPlugin from '../plugin-modified-star/index.ts';
import star from '../plugin-modified-star/package.json' with { type: 'json' };
import DirPlugin from '../plugin-dir/index.ts';
import dir from '../plugin-dir/package.json' with { type: 'json' };
import StatsPlugin from '../plugin-stats/index.ts';
import stats from '../plugin-stats/package.json' with { type: 'json' };

test('box and star compose in registration order, including with either omitted', () => {
  for (const [plugins, suffix] of [
    [[BoxPlugin, ModifiedStarPlugin], ' (box) *'],
    [[ModifiedStarPlugin, BoxPlugin], ' * (box)'],
    [[BoxPlugin], ' (box)'],
    [[ModifiedStarPlugin], ' *'],
    [[], ''],
  ]) {
    const { cli, registry } = createApp();
    for (const Plugin of plugins) {
      assert.ok(registry.load(new Plugin(), Plugin === BoxPlugin ? box : star).ok);
    }
    cli.execute('init');
    cli.execute(plugins.includes(BoxPlugin) ? 'create box x 0 0 160 60 start' : 'create g x');
    assert.equal(cli.execute('tree x').split('\n')[0], 'g#x' + suffix);
  }
});

test('real save/read, undo/redo, failed commands and queries preserve the right baseline', t => {
  const path = mkdtempSync(join(tmpdir(), 'star-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  const file = JSON.stringify(join(path, 'saved.svg'));
  const { cli, registry } = createApp();
  for (const [Plugin, manifest] of [[StatsPlugin, stats], [DirPlugin, dir], [BoxPlugin, box], [ModifiedStarPlugin, star]]) {
    assert.ok(registry.load(new Plugin(), manifest).ok);
  }
  const run = line => cli.execute(line);
  run('init');
  run('create g flow');
  run('create box b 0 0 160 60 start in flow');
  assert.match(run('tree'), /g#b \(box\) \*/);
  assert.match(run('save ' + file), /^saved/);
  const clean = run('tree');
  assert.doesNotMatch(clean, /\*/);
  run('set b label end');
  const dirty = run('tree');
  assert.deepEqual(dirty.split('\n').map(line => line.endsWith(' *')), [true, true, true, false, true]);
  assert.match(run('tree b'), /^g#b \(box\) \*/);
  assert.match(run('delete b-label'), /^error:/);
  assert.match(run('save ' + JSON.stringify(join(path, 'missing', 'bad.svg'))), /^error:/);
  assert.match(run('read ' + JSON.stringify(join(path, 'missing.svg'))), /^error:/);
  assert.match(run('stats'), /total 2, containers 2/);
  assert.doesNotMatch(run('dir'), /^error:/);
  assert.equal(run('tree'), dirty);
  run('undo');
  assert.equal(run('tree'), clean);
  run('redo');
  assert.equal(run('tree'), dirty);
  assert.match(run('read ' + file), /^read /);
  assert.equal(run('tree'), clean);
  run('set b fill red');
  assert.deepEqual(run('tree').split('\n').map(line => line.endsWith(' *')), [true, true, true, true, false]);
  run('set b fill #4a90d9');
  assert.equal(run('tree'), clean);
  run('init');
  assert.equal(run('tree'), 'svg (800x600)');
});
