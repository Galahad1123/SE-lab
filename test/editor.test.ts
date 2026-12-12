import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,readFileSync,rmSync,writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDefaultCli, createDefaultCodec } from '../src/host/createApp.ts';
import { Tokenizer } from '../src/cli/Tokenizer.ts';

class Session {
  readonly cli=createDefaultCli();
  run(line: string): string { const output=this.cli.execute(line); assert.ok(!output.startsWith('error:'),`${line}: ${output}`); return output; }
  constructor() { this.run('init'); }
}
test('six shapes, quoted text, comments, geometry scaling and styles',()=>{
  const s=new Session();
  for (const cmd of ['create g scene','create rect r 1 2 3 4 red in scene','create circle c 5 6 7','create ellipse e 1 2 3 4','create line l 0 1 2 3 black','create text t 10 20 "你好 world"']) s.run(cmd);
  s.run('scale scene 2'); s.run('move scene 1 3');
  assert.match(s.run('show r'),/x=3 y=7 width=6 height=8 fill=red/);
  assert.match(s.run('tree'),/你好 world/);
  s.run('set t text ""'); assert.match(s.run('show t'),/text=""/);
  assert.equal(s.run('# comment'),'');
  assert.equal(new Tokenizer().parse('create text t 1 2 "in"').at(-1),'in');
});
test('atomic errors preserve document and redo, including recursive overflow',()=>{
  const s=new Session(); s.run('create g scene'); s.run('create rect a 1 2 3 4 in scene'); s.run('create rect b 1e308 0 1 1 in scene');
  const before=s.run('tree');
  assert.match(s.cli.execute('scale scene 10'),/^error:/); assert.equal(s.run('tree'),before);
  s.run('move a 1 1'); s.run('undo');
  for (const cmd of ['create rect a 0 0 1 1','set a nope 1','set a width -1','move a NaN 1','scale a 0','create box q','addto scene scene','group bad a scene','create g x in a','create g x in absent']) {
    assert.match(s.cli.execute(cmd),/^error:/,cmd); assert.equal(s.run('tree'),before,cmd);
  }
  s.run('redo'); assert.match(s.run('show a'),/x=2 y=3/);
});
test('group preserves document order; undo restores all original parents and z-order',()=>{
  const s=new Session(); for (const c of ['create g outer','create rect a 1 2 3 4 in outer','create circle b 1 2 3','create text c 1 2 "label" in outer']) s.run(c);
  const before=s.run('tree'); s.run('group collected b c a');
  assert.match(s.run('tree collected'),/rect#a[\s\S]*text#c[\s\S]*circle#b/);
  s.run('undo'); assert.equal(s.run('tree'),before); s.run('redo');
  s.run('addto outer collected'); s.run('ungroup collected');
  assert.match(s.run('show b'),/parent=g#outer/);
  assert.match(s.cli.execute('ungroup outer'),/cannot ungroup top-level container/);
  s.run('front a'); assert.ok(s.run('tree outer').indexOf('rect#a')>s.run('tree outer').indexOf('circle#b'));
  s.run('back a'); assert.ok(s.run('tree outer').indexOf('rect#a')<s.run('tree outer').indexOf('circle#b'));
  const grouped=s.run('tree'); s.run('delete outer'); s.run('undo'); assert.equal(s.run('tree'),grouped);
});
test('new edit clears redo; displays and failed IO preserve history; successful IO is barrier',()=>{
  const s=new Session(); s.run('create g a'); s.run('undo'); s.run('create g b'); assert.equal(s.cli.execute('redo'),'error: nothing to redo');
  s.run('tree'); s.run('help'); s.run('show b'); s.run('canvas');
  assert.match(s.cli.execute('read definitely-not-there.svg'),/cannot read file/);
  s.run('undo'); s.run('redo'); s.run('canvas 200 300');
  assert.equal(s.cli.execute('undo'),'error: undo not allowed after io command');
  s.run('create g c'); s.run('undo'); assert.equal(s.run('tree'),'svg (200x300)\n└── g#b');
});
test('SVG round trip, unicode, escaping, missing IDs reserve future IDs, data-kind degrades',()=>{
  const codec=createDefaultCodec();
  const xml='<svg width="400" height="300"><rect/><rect id="rect1"/><g data-kind="box"><text x="1" y="2">中文 &amp; &lt; &#x1F600;</text></g></svg>';
  const result=codec.decode(xml);
  assert.deepEqual(result.warnings,['warning: assigned id rect2 to unnamed <rect>','warning: assigned id g1 to unnamed <g>','warning: assigned id text1 to unnamed <text>']);
  const encoded=codec.encode(result.document); assert.equal(codec.encode(codec.decode(encoded).document),encoded);
  assert.match(encoded,/中文 &amp; &lt; 😀/);
  for (const bad of ['<svg><g id="a"/><g id="a"/></svg>','<svg><g></svg>','<svg><path/></svg>','<!DOCTYPE svg><svg/>','<svg><rect width="oops"/></svg>','<svg><g transform="translate(1,2)"/></svg>','<svg><rect><circle/></rect></svg>']) assert.throws(()=>codec.decode(bad),bad);
});
test('real files: save/read barrier, failed import leaves current document and history intact',()=>{
  const dir=mkdtempSync(join(tmpdir(),'svg-lab-'));
  try {
    const file=join(dir,'demo.svg'), bad=join(dir,'bad.svg'); const s=new Session(); s.run('create text t 1 2 "A & B"');
    s.run(`save "${file}"`); assert.match(readFileSync(file,'utf8'),/A &amp; B/);
    assert.match(s.cli.execute('undo'),/undo not allowed/);
    s.run(`read "${file}"`); s.run('move t 1 1');
    const before=s.run('tree'); writeFileSync(bad,'<svg><g></svg>');
    assert.match(s.cli.execute(`read "${bad}"`),/^error:/); assert.equal(s.run('tree'),before);
    s.run('undo'); assert.match(s.run('show t'),/x=1 y=2/); s.run('save');
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
test('no-document errors and invalid syntax are one line and recoverable',()=>{
  const c=createDefaultCli();
  for (const name of ['tree','undo','save','create g a']) assert.equal(c.execute(name),"error: no document. use 'init' or 'read' first");
  assert.match(c.execute('help'),/addto/); assert.match(c.execute('init 1 2 3'),/^error:/);
  c.execute('init'); assert.match(c.execute('create text x 1 2 "oops'),/^error: unterminated double quote$/);
});
