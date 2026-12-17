import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../../host/createApp.ts';
import BoxPlugin from '../plugin-box/index.ts';
import box from '../plugin-box/package.json' with { type: 'json' };
import StatsPlugin from '../plugin-stats/index.ts';
import stats from '../plugin-stats/package.json' with { type: 'json' };

function setup() {
  const app = createApp();
  assert.deepEqual(app.registry.load(new BoxPlugin(), box), { ok: true });
  return { ...app, run: line => app.cli.execute(line) };
}

test('§6.1 B session, stats, SVG round-trip and optional fallback', t => {
  const previous = process.cwd();
  const cwd = mkdtempSync(join(tmpdir(), 'box-session-'));
  t.after(() => { process.chdir(previous); rmSync(cwd, { recursive: true, force: true }); });
  process.chdir(cwd);
  const { run, registry, codec, runtime } = setup();
  const input = readFileSync(new URL('box.txt', import.meta.url), 'utf8').trimEnd();
  const expected = readFileSync(new URL('box.expected', import.meta.url), 'utf8').replaceAll('\r\n', '\n').split('\n').slice(1);
  assert.deepEqual((input.split('\n').map(run).join('\n') + '\n').split('\n'), expected);
  assert.ok(registry.load(new StatsPlugin(), stats).ok);
  assert.equal(run('stats'), 'rect: 2  text: 2  line: 1  (total 5, containers 3)');
  const xml = readFileSync('flowchart-box.svg', 'utf8');
  assert.match(xml, /<g id="n1" data-kind="box">/);
  const tree = run('tree');
  assert.match(run('read flowchart-box.svg'), /8 elements/);
  assert.equal(run('tree'), tree);
  assert.equal(codec.encode(runtime.document), xml);
  run('set n1 label "A & B"');
  assert.match(codec.encode(runtime.document), /A &amp; B/);
  assert.match(run('ungroup n1'), /^error: cannot ungroup composite shape: n1$/);
  const plain = createApp().cli;
  assert.match(plain.execute('read flowchart-box.svg'), /8 elements/);
  assert.equal(plain.execute('tree'), tree.replaceAll(' (box)', ''));
  assert.equal(plain.execute('set n1 label x'), 'error: unknown attribute: label');
  assert.match(plain.execute('create box b 1 2 3 4 x'), /unknown shape type/);
});

test('each box edit is one undo unit, including after nesting and ordinary group edits', () => {
  const { run } = setup();
  run('init');
  run('create g parent');
  run('create box b 1 2 3 4 old in parent');
  run('create box c 5 6 7 8 inner in b');
  const before = run('tree');
  assert.match(before, /g#c \(box\)/);
  run('set b fill red');
  const filled = run('tree');
  assert.match(filled, /b-rect .*fill=red/);
  assert.match(filled, /c-rect .*fill=#4a90d9/);
  run('set b label new');
  const changed = run('tree');
  assert.match(changed, /b-label .*"new"/);
  for (const [command, tree] of [['undo', filled], ['undo', before], ['redo', filled], ['redo', changed]]) {
    assert.doesNotMatch(run(command), /^error:/);
    assert.equal(run('tree'), tree);
  }
  run('move b 10 20');
  assert.match(run('tree'), /c-rect x=15 y=26/);
  run('delete b');
  assert.doesNotMatch(run('tree'), /\(box\)/);
  run('undo');
  run('undo');
  assert.equal(run('tree'), changed);
});

test('invalid subtree mutations and ID collisions leave no partial result or history', () => {
  const { run } = setup();
  run('init');
  run('create g parent');
  run('create box b 1 2 3 4 old in parent');
  run('create g taken-rect');
  run('create g other-label');
  run('move b 5 5');
  run('undo');
  const before = run('tree');
  for (const command of ['delete b-rect', 'addto parent b-label', 'group g b-rect',
    'ungroup b', 'create box taken 1 2 3 4 x', 'create box other 1 2 3 4 x', 'create box b 1 2 3 4 x']) {
    assert.match(run(command), /^error:/, command);
    assert.equal(run('tree'), before);
  }
  assert.match(run('redo'), /^redone: box#b moved/);
});

test('malformed reads reject the whole document and preserve history', t => {
  const dir = mkdtempSync(join(tmpdir(), 'bad-box-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'bad.svg');
  const { run } = setup();
  run('init');
  run('create g original');
  const original = run('tree');
  for (const [extra, error] of [
    ['', /requires text#b-label/],
    ['<circle id="b-label"/>', /requires text#b-label/],
    ['<text id="b-label"/><g id="b-rect"/>', /id already exists: b-rect/],
  ]) {
    writeFileSync(file, `<svg><g id="b" data-kind="box"><rect id="b-rect"/>${extra}</g></svg>`);
    assert.match(run('read ' + JSON.stringify(file)), error);
    assert.equal(run('tree'), original);
  }
  assert.match(run('undo'), /undone: g#original/);
});


test('复合图形用编辑前的标题反馈撤销，普通属性与重新读回的框保持各自语义', () => {
  const { run, codec, runtime } = setup();
  run('init');
  run('create g group');
  assert.equal(run('create box n 1 2 120 40 "第一版" in group'),
    'box#n created (g#n + rect#n-rect + text#n-label) in g#group');
  assert.equal(run('move n -3 8'), 'box#n moved by (-3,8)');
  assert.equal(run('undo'), 'box#n moved back by (3,-8)');
  assert.equal(run('set n fill red'), 'box#n fill propagated to n-rect');
  assert.equal(run('set n label "第二版"'), 'box#n label updated: "第二版"');
  assert.equal(run('set n label "第三版"'), 'box#n label updated: "第三版"');
  assert.equal(run('undo'), 'box#n label restored: "第二版"');
  assert.equal(run('undo'), 'box#n label restored: "第一版"');
  assert.equal(run('redo'), 'redone: box#n label updated: "第二版"');
  const xml = codec.encode(runtime.document);
  runtime.replace(codec.decode(xml).document, undefined, 'read');
  assert.equal(run('set n label "读回"'), 'box#n label updated: "读回"');
  assert.equal(run('undo'), 'box#n label restored: "第二版"');
  assert.equal(run('set n stroke black'), 'box#n updated: stroke="black"');
  assert.equal(run('set n-rect fill blue'), 'rect#n-rect updated: fill="blue"');
});
