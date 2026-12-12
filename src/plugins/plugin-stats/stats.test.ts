import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Container, Shape, SvgDocument } from '../../public.ts';
import { StatsCommand } from './index.ts';

class Group extends Container {
  readonly tag = 'g';
  clone() { return this.copyChildrenTo(new Group(this.id)); }
}
class Leaf extends Shape {
  readonly tag: string;
  protected geometry = [];
  protected xKeys = [];
  protected yKeys = [];
  constructor(id: string, tag: string) { super(id); this.tag = tag; }
  clone() { return this.copyTo(new Leaf(this.id, this.tag)); }
}

test('stats excludes the root, counts empty groups and follows current depth-first order', () => {
  const document = new SvgDocument();
  const stats = new StatsCommand();
  const run = () => stats.execute([], { document });
  assert.equal(run(), '(total 0, containers 0)');
  document.add(new Group('group'));
  document.add(new Group('empty'), 'group');
  assert.equal(run(), '(total 0, containers 2)');
  document.add(new Leaf('a', 'text'), 'group');
  document.add(new Leaf('b', 'rect'));
  document.add(new Leaf('c', 'text'));
  assert.equal(run(), 'text: 2  rect: 1  (total 3, containers 2)');
  document.order('b', false);
  assert.equal(run(), 'rect: 1  text: 2  (total 3, containers 2)');
  assert.throws(() => stats.execute(['x'], { document }), /usage: stats/);
});
