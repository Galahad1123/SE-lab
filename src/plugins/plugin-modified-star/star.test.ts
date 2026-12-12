import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Container, SvgDocument, type DocumentEventKind } from '../../public.ts';
import { ModifiedStar } from './index.ts';

class Group extends Container {
  readonly tag = 'g';
  clone() { return this.copyChildrenTo(new Group(this.id)); }
}

function fixture() {
  const star = new ModifiedStar();
  const document = new SvgDocument();
  const send = (kind: DocumentEventKind) => star.onEvent({ kind, document: document.clone() });
  const marked = () => [undefined, ...document.all()]
    .filter(shape => star.decorate({ shape, document }) === '*')
    .map(shape => shape?.id ?? 'root');
  send('init');
  return { document, send, marked };
}

test('init → new → save → edit → undo to saved point → redo → read → init', () => {
  const { document, send, marked } = fixture();
  assert.deepEqual(marked(), []);
  document.add(new Group('a'));
  document.add(new Group('b'), 'a');
  document.add(new Group('c'));
  send('edit');
  assert.deepEqual(marked(), ['root', 'a', 'b', 'c']);
  document.find('b').set('fill', 'blue');
  send('save');
  assert.deepEqual(marked(), []);
  document.find('b').set('fill', 'red');
  send('edit');
  assert.deepEqual(marked(), ['root', 'a', 'b']);
  document.find('b').set('fill', 'blue');
  send('undo');
  assert.deepEqual(marked(), []);
  document.find('b').set('fill', 'red');
  send('redo');
  assert.deepEqual(marked(), ['root', 'a', 'b']);
  send('read');
  assert.deepEqual(marked(), []);
  document.find('b').set('fill', 'red');
  send('edit');
  assert.deepEqual(marked(), []);
  document.delete('a');
  send('edit');
  assert.deepEqual(marked(), ['root']);
  document.delete('c');
  send('init');
  assert.deepEqual(marked(), []);
});

test('reordering, reparenting, deletion and canvas size affect the appropriate rows', () => {
  const { document, send, marked } = fixture();
  for (const id of ['a', 'b']) document.add(new Group(id));
  for (const id of ['x', 'y']) document.add(new Group(id), 'a');
  send('save');
  document.order('x', true);
  send('edit');
  assert.deepEqual(marked(), ['root', 'a']);
  document.addto('b', 'x');
  send('edit');
  assert.deepEqual(marked(), ['root', 'a', 'b']);
  document.addto('a', 'x');
  document.order('x', false);
  send('edit');
  assert.deepEqual(marked(), []);
  document.resize(640, 480);
  send('resize');
  assert.deepEqual(marked(), ['root']);
  document.resize(800, 600);
  send('resize');
  assert.deepEqual(marked(), []);
  document.delete('x');
  send('edit');
  assert.deepEqual(marked(), ['root', 'a']);
});

test('instances with identical ids have independent baselines', () => {
  const left = fixture(), right = fixture();
  for (const item of [left, right]) item.document.add(new Group('x'));
  left.send('edit');
  right.send('save');
  assert.deepEqual(left.marked(), ['root', 'x']);
  assert.deepEqual(right.marked(), []);
  left.send('edit');
  assert.deepEqual(left.marked(), ['root', 'x']);
});
