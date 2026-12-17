import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/host/createApp.ts';
import { Shape } from '../src/public.ts';

class Note extends Shape {
  readonly tag = 'note';
  protected readonly geometry = ['x'];
  protected readonly xKeys = ['x'];
  protected readonly yKeys = [];
  clone(): Note { return this.copyTo(new Note(this.id)); }

  creationSummary() { return 'note created with annotation'; }
  moveFeedback(dx: number) { return { message: 'shift ' + dx, undo: 'reverse ' + dx }; }
  attributeFeedback(attr: string, value: string) {
    const old = this.attributes.get(attr) ?? 'unset';
    return { message: attr + ' ' + value, undo: 'restore ' + old };
  }
}

test('图形命令保留定制回显，撤销使用每次编辑前的值，失败不覆盖历史', () => {
  const app = createApp();
  const run = (line: string) => app.cli.execute(line);
  class Notes {
    readonly name = 'note';
    readonly svgTag = 'note';
    create(id: string) { return new Note(id); }
    read({ id }: { id: string }) { return new Note(id); }
  }
  assert.ok(app.registry.load({ activate(ctx) { ctx.registerShape(new Notes()); } },
    { name: 'notes', contributes: { shapes: ['note'] } }).ok);
  run('init');
  run('create g scene');
  assert.equal(run('create note a in scene'), 'note created with annotation in g#scene');
  assert.equal(run('move a 8 0'), 'shift 8');
  assert.equal(run('undo'), 'reverse 8');
  assert.equal(run('redo'), 'redone: shift 8');
  assert.equal(run('set a fill pink'), 'fill pink');
  assert.equal(run('set a fill red'), 'fill red');
  assert.equal(run('set a nope 1'), 'error: unknown attribute: nope');
  assert.equal(run('undo'), 'restore pink');
  assert.equal(run('undo'), 'restore unset');
  assert.equal(run('redo'), 'redone: fill pink');
});
