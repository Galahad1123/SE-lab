import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Registry } from '../src/extensions/Registry.ts';
import { PanelProvider } from './fixtures/probe-plugin/index.ts';
import type { PluginManifest, ShapeProvider } from '../src/public.ts';

test('显式 null 不是缺省贡献列表，错误清单不得激活', () => {
  for (const contributes of [null, { shapes: null }, { attributes: null }]) {
    let activated = false;
    const result = new Registry().load({ activate() { activated = true; } },
      { name: 'invalid', contributes } as unknown as PluginManifest);
    assert.equal(activated, false);
    assert.match(result.error!, /invalid plugin manifest/);
  }
});

test('图形读取时机只能声明为布尔值，错误元数据不应被静默忽略', () => {
  const provider = Object.assign(new PanelProvider(), { readOnOpen: 'yes' });
  const registry = new Registry();
  const result = registry.load({ activate(ctx) { ctx.registerShape(provider as unknown as ShapeProvider); } },
    { name: 'invalid', contributes: { shapes: ['probe-panel'] } });
  assert.match(result.error!, /invalid extension: shapes\/probe-panel/);
  assert.equal(registry.shapes().length, 0);
});
