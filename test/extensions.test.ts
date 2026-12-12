import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/host/createApp.ts';
import { Registry } from '../src/extensions/Registry.ts';
import { SvgDocument } from '../src/public.ts';
import type { Plugin, PluginContext, PluginManifest, AttributeContext, AttributeHandler, TreeDecorator, TreeRow, DocumentEvent, Command, CommandContext } from '../src/public.ts';
import ProbePlugin, { Panel, PanelProvider, PingCommand, PanelMarker, PairFill } from './fixtures/probe-plugin/index.ts';

const manifest=JSON.parse(readFileSync(new URL('./fixtures/probe-plugin/package.json',import.meta.url),'utf8')) as PluginManifest;
function appWithProbe() {
  const app=createApp();
  assert.deepEqual(app.registry.load(new ProbePlugin(),manifest),{ok:true});
  return app;
}
function run(app: ReturnType<typeof createApp>,line: string): string {
  const output=app.cli.execute(line);
  assert.ok(!output.startsWith('error:'),line+': '+output);
  return output;
}
function load(app: ReturnType<typeof createApp>,plugin: Plugin,manifest: PluginManifest): void {
  assert.deepEqual(app.registry.load(plugin,manifest),{ok:true});
}

test('default assembly has all Phase 1 commands and shapes; empty registry starts',()=>{
  const app=createApp();
  assert.equal(app.registry.commands().length,19);
  assert.deepEqual(app.registry.shapes().map(p=>p.name),['rect','circle','ellipse','line','text','g']);
  assert.equal(app.cli.execute('probe-ping'),'error: unknown command: probe-ping');
  const empty=createApp({builtins:false});
  assert.equal(empty.registry.commands().length,0);
  assert.equal(empty.cli.execute('help'),'error: unknown command: help');
  assert.deepEqual(empty.registry.load(new ProbePlugin(),manifest),{ok:true});
  assert.equal(empty.cli.execute('probe-ping'),'pong');
});

test('four extension points register and run; help includes document-independent command',()=>{
  const app=appWithProbe();
  assert.equal(run(app,'probe-ping'),'pong');
  assert.match(run(app,'help'),/probe-ping/);
  run(app,'init'); run(app,'create probe-panel p');
  assert.match(run(app,'tree'),/g#p \(probe\)/);
  const before=run(app,'tree');
  run(app,'set p pair-fill red');
  assert.equal((run(app,'tree').match(/fill=red/g)??[]).length,2);
  run(app,'undo'); assert.equal(run(app,'tree'),before);
  run(app,'redo'); assert.equal((run(app,'tree').match(/fill=red/g)??[]).length,2);
  const after=run(app,'tree'); run(app,'probe-ping'); run(app,'undo'); assert.equal(run(app,'tree'),before);
  run(app,'redo'); assert.equal(run(app,'tree'),after);
});

test('fallback attributes, absent handlers and independent application instances',()=>{
  const app=createApp(); run(app,'init'); run(app,'create rect r 0 0 10 10');
  run(app,'set r fill red');
  assert.equal(app.cli.execute('set r label title'),'error: unknown attribute: label');
  assert.equal(app.cli.execute('set r pair-fill red'),'error: unknown attribute: pair-fill');
  const another=appWithProbe();
  assert.equal(app.registry.decorators().length,0);
  assert.equal(another.registry.decorators().length,1);
  assert.doesNotMatch(run(app,'tree'),/probe/);
});

test('handler partial failure rolls back document and redo; no fallback after failure',()=>{
  const app=appWithProbe(); run(app,'init'); run(app,'create probe-panel p');
  run(app,'move p 1 2'); run(app,'undo');
  const before=run(app,'tree');
  class Broken implements AttributeHandler {
    readonly name='broken';
    handles(c: AttributeContext,a: string): boolean { return c.shape.id==='p' && a==='fill'; }
    apply(c: AttributeContext,_a: string,v: string): void { c.document.find('p-left').set('fill',v); throw new Error('partial failure'); }
  }
  load(app,{activate:c=>c.registerAttribute(new Broken())},{name:'broken-plugin',contributes:{attributes:['broken']}});
  assert.equal(app.cli.execute('set p fill blue'),'error: partial failure');
  assert.equal(run(app,'tree'),before);
  run(app,'redo'); assert.match(run(app,'show p-left'),/x=1 y=2/);
  run(app,'undo'); assert.equal(run(app,'tree'),before);
  run(app,'undo'); assert.equal(run(app,'tree'),'svg (800x600)');
});

test('ambiguous attribute handlers reject without mutation or history changes',()=>{
  const app=appWithProbe(); run(app,'init'); run(app,'create probe-panel p');
  class OtherFill extends PairFill { override readonly name='other-fill'; }
  load(app,{activate:c=>c.registerAttribute(new OtherFill())},{name:'other',contributes:{attributes:['other-fill']}});
  const before=run(app,'tree');
  assert.equal(app.cli.execute('set p pair-fill red'),'error: ambiguous attribute handler: p/pair-fill');
  assert.equal(run(app,'tree'),before);
  run(app,'undo'); assert.equal(run(app,'tree'),'svg (800x600)');
});

test('predicates and escaped transaction drafts cannot mutate live state',()=>{
  const app=appWithProbe(); run(app,'init'); run(app,'create probe-panel p');
  class MutatingPredicate implements AttributeHandler {
    readonly name='mutating-predicate';
    handles(c: AttributeContext,_a: string): boolean { c.shape.set('fill','wrong'); return false; }
    apply(): void { throw new Error('must not run'); }
  }
  load(app,{activate:c=>c.registerAttribute(new MutatingPredicate())},{name:'predicate',contributes:{attributes:['mutating-predicate']}});
  run(app,'set p fill green');
  assert.match(run(app,'tree'),/g#p fill=green/);
  let escaped: SvgDocument | undefined;
  app.runtime.edit('capture',draft=>{ escaped=draft; draft.find('p-left').set('fill','blue'); });
  escaped!.find('p-left').set('fill','wrong');
  assert.match(run(app,'show p-left'),/fill=blue/);
  const snapshot=app.runtime.document; snapshot.delete('p');
  assert.match(run(app,'tree'),/g#p/);
});

test('subtree ID conflicts and composite invariants are atomic for ordinary commands',()=>{
  const app=appWithProbe(); run(app,'init'); run(app,'create rect p-left 0 0 1 1');
  const before=run(app,'tree');
  assert.equal(app.cli.execute('create probe-panel p'),'error: id already exists: p-left');
  assert.equal(run(app,'tree'),before);
  run(app,'delete p-left'); run(app,'create probe-panel p'); run(app,'create g outer');
  const intact=run(app,'tree');
  for (const line of ['delete p-left','addto outer p-left','group stolen p-left','ungroup p']) {
    assert.match(app.cli.execute(line),/^error:/);
    assert.equal(run(app,'tree'),intact);
  }
  run(app,'move p 2 3'); run(app,'undo'); assert.equal(run(app,'tree'),intact);
  run(app,'create probe-panel nested in p'); run(app,'delete p'); run(app,'undo');
  assert.match(run(app,'tree'),/g#nested/);
});

test('provider read/write round trip, unknown-kind degradation and malformed read rejection',()=>{
  const app=appWithProbe(); run(app,'init'); run(app,'create probe-panel p');
  run(app,'set p pair-fill blue');
  const xml=app.codec.encode(app.runtime.document);
  assert.match(xml,/data-kind="probe-panel"/);
  const restored=app.codec.decode(xml).document;
  assert.ok(restored.find('p') instanceof Panel);
  assert.equal(app.codec.encode(restored),xml);
  const plain=createApp().codec.decode(xml).document;
  assert.ok(!(plain.find('p') instanceof Panel));
  assert.equal(plain.find('p').children.length,2);
  assert.doesNotMatch(createApp().codec.encode(plain),/data-kind/);
  assert.throws(()=>app.codec.decode('<svg><g id="p" data-kind="probe-panel"><rect id="p-left"/></g></svg>'),/requires left/);
  assert.throws(()=>app.codec.decode('<svg><g id="p" data-kind="probe-panel"><rect id="p-left"/><text id="p-right"/></g></svg>'),/requires left/);
  assert.throws(()=>app.codec.decode('<svg><g id="p" data-kind="probe-panel"><rect id="p-left"/><rect id="p-left"/></g></svg>'),/id already exists/);
});

test('registration failures discard all staged categories and preserve prior plugins',()=>{
  for (const failure of ['throw','mismatch','duplicate'] as const) {
    const app=appWithProbe();
    class NewCommand extends PingCommand { override readonly name='new-command'; }
    const result=app.registry.load({activate(c) {
      c.registerCommand(new NewCommand());
      if (failure==='throw') throw new Error('boom');
      if (failure==='duplicate') c.registerDecorator(new PanelMarker());
    }},{name:'bad',contributes:{commands:failure==='mismatch'?['absent']:['new-command']}});
    assert.equal(result.ok,false);
    assert.match(result.error!,failure==='throw'?/^error: plugin failed to activate: bad \(boom\)$/:failure==='mismatch'?/^error: plugin manifest mismatch: bad/:/^error: duplicate registration: decorators\/probe-label$/);
    assert.equal(app.registry.command('new-command'),undefined);
    assert.equal(app.cli.execute('probe-ping'),'pong');
  }
  const app=createApp({builtins:false});
  const result=app.registry.load({activate(c) { new ProbePlugin().activate(c); throw new Error('after all registrations'); }},manifest);
  assert.equal(result.ok,false);
  assert.equal(app.registry.shapes().length+app.registry.commands().length+app.registry.decorators().length+app.registry.attributes().length,0);
});

test('duplicates in every category reject; swallowed errors cannot commit partial registration',()=>{
  const callbacks: ((c: PluginContext)=>void)[]=[
    c=>c.registerShape(new PanelProvider()),c=>c.registerCommand(new PingCommand()),
    c=>c.registerDecorator(new PanelMarker()),c=>c.registerAttribute(new PairFill()),
  ];
  for (const register of callbacks) {
    const app=appWithProbe();
    const result=app.registry.load({activate(c){ try { register(c); } catch {} }},{name:'duplicate'});
    assert.equal(result.ok,false); assert.match(result.error!,/^error: duplicate registration:/);
  }
});

test('manifest comparison uses sets; options pass through; registration closes after activation',()=>{
  const registry=new Registry();
  let captured: PluginContext | undefined;
  const options={mode:'test'};
  const plugin={activate(c: PluginContext,actual?: unknown) { assert.equal(actual,options); captured=c; c.registerCommand(new PingCommand()); }};
  assert.deepEqual(registry.load(plugin,{name:'options',contributes:{commands:['probe-ping']}},options),{ok:true});
  assert.throws(()=>captured!.registerDecorator(new PanelMarker()),/registration is closed/);
  assert.equal(registry.load({activate:()=>{}},{name:'invalid',contributes:{commands:['same','same']}}).ok,false);
  const asyncResult=registry.load({async activate(c) { c.registerDecorator(new PanelMarker()); }},{name:'async',contributes:{decorators:['probe-label']}});
  assert.equal(asyncResult.ok,false); assert.equal(registry.decorators().length,0);
});

test('tree decorators compose in registration order and isolate faults and mutations',()=>{
  const app=appWithProbe();
  class Suffix implements TreeDecorator {
    readonly name: string;
    private readonly text: string;
    constructor(name: string,text: string) { this.name=name; this.text=text; }
    decorate(row: TreeRow): string { row.shape?.set('fill','wrong'); return this.text; }
  }
  class Broken implements TreeDecorator {
    readonly name='broken-label';
    decorate(): string { throw new Error('label boom'); }
  }
  load(app,{activate(c) { c.registerDecorator(new Suffix('one','[1]')); c.registerDecorator(new Broken()); c.registerDecorator(new Suffix('two','[2]')); }},{name:'labels',contributes:{decorators:['one','broken-label','two']}});
  run(app,'init'); run(app,'create probe-panel p');
  const output=app.cli.execute('tree');
  assert.match(output,/g#p \(probe\) \[1\] \[2\]/);
  assert.match(output,/error: decorator failed: broken-label \(label boom\)/);
  assert.doesNotMatch(app.codec.encode(app.runtime.document),/wrong/);
});

test('event snapshots cover save, undo to saved point, redo, init, read and resize',()=>{
  const app=createApp();
  class Observer implements TreeDecorator {
    readonly name='observer';
    readonly events: DocumentEvent[]=[];
    decorate(): string { return ''; }
    onEvent(event: DocumentEvent): void { this.events.push(event); }
  }
  const observer=new Observer();
  load(app,{activate:c=>c.registerDecorator(observer)},{name:'observer',contributes:{decorators:['observer']}});
  const directory=mkdtempSync(join(tmpdir(),'svg-events-'));
  try {
    run(app,'init'); run(app,'create rect r 0 0 10 10');
    const file=join(directory,'document.svg');
    run(app,'save '+JSON.stringify(file)); run(app,'move r 1 1'); run(app,'undo'); run(app,'redo');
    const undo=observer.events.find(e=>e.kind==='undo')!;
    assert.equal(app.codec.encode(undo.document),app.codec.encode(undo.savedDocument!));
    run(app,'read '+JSON.stringify(file)); run(app,'canvas 200 300');
    assert.deepEqual(observer.events.map(e=>e.kind),['init','edit','save','edit','undo','redo','read','resize']);
    assert.equal(observer.events[0].savedDocument,undefined);
    const count=observer.events.length;
    assert.match(app.cli.execute('set r invalid 1'),/^error:/);
    assert.equal(observer.events.length,count);
  } finally { rmSync(directory,{recursive:true,force:true}); }
});

test('provider/command/predicate invalid results fail clearly and leave CLI usable',()=>{
  const app=createApp();
  class Wrong extends PanelProvider { override create(id: string): Panel { return new Panel(id+'-wrong'); } }
  load(app,{activate:c=>c.registerShape(new Wrong())},{name:'wrong',contributes:{shapes:['probe-panel']}});
  run(app,'init'); assert.match(app.cli.execute('create probe-panel p'),/invalid shape provider result/);
  assert.equal(run(app,'tree'),'svg (800x600)');
  class BadCommand implements Command {
    readonly name='bad-command'; readonly syntax='bad-command'; readonly requiresDocument=false;
    execute(_args: readonly string[],_context: CommandContext): string { return 1 as unknown as string; }
  }
  load(app,{activate:c=>c.registerCommand(new BadCommand())},{name:'bad-command',contributes:{commands:['bad-command']}});
  assert.equal(app.cli.execute('bad-command'),'error: invalid command result: bad-command');
  assert.equal(run(app,'canvas'),'canvas 800x600');
});

test('async edit and async attribute mutation are rejected without changing state',async()=>{
  const app=appWithProbe(); run(app,'init'); run(app,'create probe-panel p');
  const before=run(app,'tree');
  assert.throws(()=>app.runtime.edit('async',async draft=>{ await Promise.resolve(); draft.delete('p'); }),/must be synchronous/);
  class AsyncHandler implements AttributeHandler {
    readonly name='async-handler';
    handles(_context: AttributeContext,attr: string): boolean { return attr==='async'; }
    async apply(context: AttributeContext): Promise<void> { context.shape.set('fill','wrong'); await Promise.resolve(); }
  }
  load(app,{activate:c=>c.registerAttribute(new AsyncHandler())},{name:'async-handler',contributes:{attributes:['async-handler']}});
  assert.equal(app.cli.execute('set p async yes'),'error: apply must be synchronous');
  await Promise.resolve();
  assert.equal(run(app,'tree'),before);
  run(app,'undo'); assert.equal(run(app,'tree'),'svg (800x600)');
});
