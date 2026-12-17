import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createApp, createDefaultCli } from '../src/host/createApp.ts';
import BoxPlugin from '../src/plugins/plugin-box/index.ts';
import manifest from '../src/plugins/plugin-box/package.json' with { type: 'json' };

// 与 final 对照。第一遍扫描优先查重，第二遍按开标签、文本和父级检查的实际顺序报错。
const cases = [
  ['<defs><linearGradient id="x"/></defs>', 'unknown shape type: defs (is the plugin loaded?)'],
  ['<g transform="translate(2,2)"><path d="M0 0L1 1"/></g>', 'unknown attribute: transform'],
  ['<g id="bad id"><path/></g>', 'invalid id'],
  ['<g>oops<path/></g>', 'unexpected text'],
  ['<g><path/>oops</g>', 'unknown shape type: path (is the plugin loaded?)'],
  ['<rect><circle><path/></circle></rect>', 'leaf shape cannot contain elements'],
  ['<rect><circle r="-1"/></rect>', 'r must be non-negative'],
  ['<g transform="scale(2)"><rect id="r"/><rect id="r"/></g>', 'id already exists: r'],
] as const;

for (const [body, expected] of cases) {
  test(`默认装配沿用 final 的首条读取错误，并保留文档和历史 ${body}`, t => {
    const dir = mkdtempSync(join(tmpdir(), 'svg-read-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const file = join(dir, 'invalid.svg');
    writeFileSync(file, `<svg>${body}</svg>`);
    const cli = createDefaultCli();
    cli.execute('init');
    cli.execute('create g original');
    cli.execute('create g pending');
    cli.execute('undo');
    const before = cli.execute('tree');
    assert.equal(cli.execute('read ' + JSON.stringify(file)), 'error: ' + expected);
    assert.equal(cli.execute('tree'), before);
    assert.equal(cli.execute('redo'), 'redone: g#pending created');
  });
}

test('内置分组和复合图形交替嵌套时，插件收到完整子树，文本不丢失也不重复', () => {
  const { codec, registry } = createApp();
  assert.deepEqual(registry.load(new BoxPlugin(), manifest), { ok: true });
  const { document } = codec.decode(`<svg>
    <g id="root"><g id="outer" data-kind="box">
      <rect id="outer-rect"/><text id="outer-label">外<![CDATA[框]]></text>
      <g id="middle"><g id="inner" data-kind="box">
        <rect id="inner-rect"/><text id="inner-label">A &amp; B</text>
      </g></g>
    </g></g>
  </svg>`);
  assert.equal(document.find('outer-label').text, '外框');
  assert.equal(document.find('inner-label').text, 'A & B');
  assert.equal(document.find('outer').label, 'box#outer');
  assert.equal(document.find('inner').label, 'box#inner');
  assert.equal(document.parentLabel(document.find('inner')), 'g#middle');
  assert.equal(document.all().length, 8);
});
