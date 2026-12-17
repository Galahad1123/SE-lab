import assert from 'node:assert/strict';
import test from 'node:test';
import { SourceMetrics } from './SourceMetrics.ts';

test('三类运行代码按路径归属，测试、依赖、生成物与独立扩展不参与 CLI 合计', () => {
  for (const [path, group] of [
    ['src/domain/Rect.ts', '内核'],
    ['src/public.ts', '内核'],
    ['src/main.ts', '装配处'],
    ['src/host/loader/Resolve.ts', '装配处'],
    ['src/plugins/builtin-shapes/Rect.ts', '插件'],
    ['src/plugins/plugin-x/index.ts', '插件'],
  ]) assert.equal(SourceMetrics.classify(path), group, path);

  for (const path of [
    'src/plugins/test/run.mjs', 'src/plugins/plugin-x/stats.test.ts', 'src/host/helpers.spec.ts',
    'src/host/test/fixture.ts', 'src/host/__tests__/index.ts', 'src/plugins/plugin-x/node_modules/x/run.js',
    'src/host/dist/index.js', 'src/host/fixture.d.ts', 'src/plugins/plugin-x/package.json',
    'src/host/verify/compare.ts', 'src/host/README.md', 'scripts/verify.ts', 'vscode/src/extension.ts', 'docs/metrics/report.ts',
  ]) assert.equal(SourceMetrics.classify(path), undefined, path);
});

test('物理行兼容 CRLF 和末行无换行，不把末尾终止符另算一行', () => {
  const lines = (text: string) => SourceMetrics.measure('src/main.ts', text).lines;
  assert.equal(lines(''), 0);
  assert.equal(lines('a();\r\n\r\n// 注释\r\n'), 3);
  assert.equal(lines('a();\n\n// 注释'), 3);
});

test('语法树区分类型、注释、字符串和可执行判定，嵌套函数独立计入', () => {
  const cc = (text: string) => SourceMetrics.measure('src/main.ts', text).complexity;
  assert.equal(cc('interface A { run(): void } // if && ||'), 0);
  assert.equal(cc('function f() { return "if || case ?"; }'), 1);
  // 一个方法、一个回调、if、&& 和三元表达式。
  assert.equal(cc('class X { f() { if (a && b) return arr.map(x => x ? 1 : 0); } }'), 5);
  // 一个函数、case、for、catch。default、else、finally 不额外计分。
  assert.equal(cc('function f() { try { switch(a){case 1: for(;;) break; default: break;} } catch {} finally {} }'), 4);
  assert.equal(cc('function f(a = {}) { return a?.b ?? 0; }'), 4);
  assert.equal(cc('if (process.stdin.isTTY) input.prompt();'), 2);
});
