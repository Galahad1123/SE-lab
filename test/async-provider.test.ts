import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { test } from 'node:test';
import { createApp } from '../src/host/createApp.ts';
import type { Shape, ShapeProvider } from '../src/public.ts';

/** 模拟未做类型检查的外部插件，两个同步入口都违规返回被拒绝的 Promise。 */
class AsyncProvider implements ShapeProvider {
  readonly name = 'async-shape';
  readonly svgTag = 'async-shape';

  create(): Shape {
    return Promise.reject(new Error('create failed')) as unknown as Shape;
  }

  read(): Shape {
    return Promise.reject(new Error('read failed')) as unknown as Shape;
  }
}

for (const operation of ['create', 'read']) {
  test(`异步图形提供器的 ${operation} 失败后无未处理的拒绝，原文档和历史仍可使用`, async () => {
    const { cli, codec, registry } = createApp();
    const result = registry.load(
      { activate: context => context.registerShape(new AsyncProvider()) },
      { name: 'async-provider', contributes: { shapes: ['async-shape'] } },
    );
    assert.deepEqual(result, { ok: true });
    cli.execute('init');
    cli.execute('create g original');
    cli.execute('undo');
    const message = 'invalid shape provider result: bad';
    if (operation === 'create') {
      assert.equal(cli.execute('create async-shape bad'), 'error: ' + message);
    } else {
      assert.throws(() => codec.decode('<svg><async-shape id="bad"/></svg>'), { message });
    }

    // 等待一轮事件循环，让 node:test 能捕获未处理的 Promise 拒绝。
    await setImmediate();
    assert.equal(cli.execute('tree'), 'svg (800x600)');
    assert.equal(cli.execute('redo'), 'redone: g#original created');
    assert.match(cli.execute('tree'), /g#original/);
  });
}
