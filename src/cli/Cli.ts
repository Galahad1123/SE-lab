import { Editor } from '../application/Editor.ts';
import { EditCommand } from '../application/EditCommand.ts';
import { SvgDocument } from '../domain/SvgDocument.ts';
import { ShapeFactory } from '../domain/ShapeFactory.ts';
import { SvgFileStore } from '../infrastructure/SvgFileStore.ts';
import { Tokenizer } from './Tokenizer.ts';
import { TreeFormatter } from './TreeFormatter.ts';
export class Cli {
  private editor=new Editor();
  private tokenizer=new Tokenizer();
  private formatter=new TreeFormatter();
  private store=new SvgFileStore();
  private factory=new ShapeFactory();
  private handlers=new Map<string,{syntax: string; run: (a: string[])=>string}>();
  constructor() {
    this.register('init','init [w] [h]',a=>{ this.arity(a,0,2); const d=new SvgDocument(a[0]===undefined?800:this.number(a[0]),a[1]===undefined?600:this.number(a[1])); this.editor.load(d); return `canvas ${d.width}x${d.height} created`; });
    this.register('read','read <file.svg>',a=>{ this.arity(a,1); const result=this.store.read(a[0]); this.editor.load(result.document,a[0]); return [...result.warnings,`read ${a[0]} (${result.document.all().length} elements)`].join('\n'); });
    this.register('save','save [file.svg]',a=>{ this.arity(a,0,1); const d=this.editor.document, path=a[0]??this.editor.path; if (!path) throw new Error('no file path. use save <file.svg>'); this.store.save(path,d); this.editor.barrier(); return `saved to ${path} (${d.all().length} elements)`; });
    this.register('canvas','canvas [w] [h]',a=>{ this.arity(a,0,2); const d=this.editor.document; if (!a.length) return `canvas ${d.width}x${d.height}`; this.arity(a,2); const next=d.clone(); next.resize(this.number(a[0]),this.number(a[1])); this.editor.load(next,this.editor.path); return `canvas resized to ${next.width}x${next.height}`; });
    this.register('create','create <type> <id> [params...] [in <containerId>]',a=>{
      this.arity(a,2,Infinity); const [type,id,...values]=a; let parent: string|undefined;
      if (values.length>=2 && values.at(-2)==='in') { parent=values.pop(); values.pop(); }
      const shape=this.factory.create(type,id,values);
      return this.edit(`${shape.label} created${parent ? ` in g#${parent}`:''}`,d=>d.add(shape.clone(),parent));
    });
    this.register('delete','delete <id>',a=>{ this.arity(a,1); return this.edit(`${this.editor.document.find(a[0]).label} deleted`,d=>d.delete(a[0])); });
    this.register('move','move <id> <dx> <dy>',a=>{ this.arity(a,3); const dx=this.number(a[1]),dy=this.number(a[2]); return this.edit(`${this.editor.document.find(a[0]).label} moved by (${dx},${dy})`,d=>d.find(a[0]).move(dx,dy)); });
    this.register('scale','scale <id> <factor>',a=>{ this.arity(a,2); const f=this.number(a[1]); if (f<=0) throw new Error('scale factor must be positive'); return this.edit(`${this.editor.document.find(a[0]).label} scaled by ${f}`,d=>d.find(a[0]).scale(f)); });
    this.register('set','set <id> <attr> <value>',a=>{ this.arity(a,3); return this.edit(`${this.editor.document.find(a[0]).label} updated: ${a[1]}=${JSON.stringify(a[2])}`,d=>d.find(a[0]).set(a[1],a[2])); });
    this.register('group','group <newGid> <id1> [id2...]',a=>{ this.arity(a,2,Infinity); return this.edit(`g#${a[0]} created with ${a.length-1} children`,d=>d.group(a[0],a.slice(1))); });
    this.register('ungroup','ungroup <gid>',a=>{ this.arity(a,1); return this.edit(`g#${a[0]} ungrouped`,d=>d.ungroup(a[0])); });
    this.register('addto','addto <gid> <id>',a=>{ this.arity(a,2); return this.edit(`${a[1]} moved into g#${a[0]}`,d=>d.addto(a[0],a[1])); });
    for (const name of ['front','back']) this.register(name,`${name} <id>`,a=>{ this.arity(a,1); return this.edit(`${a[0]} sent to ${name}`,d=>d.order(a[0],name==='front')); });
    this.register('tree','tree [id]',a=>{ this.arity(a,0,1); return this.formatter.tree(this.editor.document,a[0]); });
    this.register('show','show <id>',a=>{ this.arity(a,1); return this.formatter.show(this.editor.document,a[0]); });
    this.register('help','help',a=>{ this.arity(a,0); return [...this.handlers.values()].map(h=>h.syntax).join('\n'); });
    this.register('undo','undo',a=>{ this.arity(a,0); return this.editor.undo(); });
    this.register('redo','redo',a=>{ this.arity(a,0); return this.editor.redo(); });
  }
  private register(name: string,syntax: string,run: (a: string[])=>string): void { this.handlers.set(name,{syntax,run}); }
  private arity(a: string[],min: number,max=min): void { if (a.length<min || a.length>max) throw new Error('invalid arguments. use help for syntax'); }
  private number(value: string): number { const n=Number(value); if (!value.trim() || !Number.isFinite(n)) throw new Error(`invalid number: ${value}`); return n; }
  private edit(message: string,action: (d: SvgDocument)=>void): string { return this.editor.execute(new EditCommand(message,action)); }
  execute(line: string): string {
    try {
      const [name,...args]=this.tokenizer.parse(line); if (!name) return '';
      const handler=this.handlers.get(name); if (!handler) throw new Error(`unknown command: ${name}`);
      if (!['init','read','help'].includes(name)) this.editor.document;
      return handler.run(args);
    } catch (error) { return `error: ${error instanceof Error ? error.message.replace(/[\r\n]+/g,' ') : String(error)}`; }
  }
}
