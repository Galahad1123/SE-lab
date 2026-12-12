import { Container, SvgDocument } from '../../public.ts';
import type { Command, CommandContext, Plugin, PluginContext } from '../../public.ts';
function arity(a: readonly string[],min: number,max=min): void { if (a.length<min || a.length>max) throw new Error('invalid arguments. use help for syntax'); }
function number(value: string): number { const n=Number(value); if (!value.trim() || !Number.isFinite(n)) throw new Error('invalid number: '+value); return n; }
export class BuiltinCommand implements Command {
  readonly name: string;
  readonly syntax: string;
  readonly requiresDocument: boolean;
  private readonly run: (args: readonly string[],context: CommandContext)=>string;
  constructor(name: string,syntax: string,run: (args: readonly string[],context: CommandContext)=>string,requiresDocument: boolean) {
    this.name=name; this.syntax=syntax; this.run=run; this.requiresDocument=requiresDocument;
  }
  execute(args: readonly string[],context: CommandContext): string { return this.run(args,context); }
}
export default class BuiltinCommands implements Plugin {
  activate(context: PluginContext): void {
    const add=(name: string,syntax: string,run: (args: readonly string[],context: CommandContext)=>string): void => {
      context.registerCommand(new BuiltinCommand(name,syntax,run,!['init','read','help'].includes(name)));
    };

    add('init','init [w] [h]',(a,ctx)=>{ arity(a,0,2); const d=new SvgDocument(a[0]===undefined?800:number(a[0]),a[1]===undefined?600:number(a[1])); ctx.replace(d,undefined,'init'); return `canvas ${d.width}x${d.height} created`; });
    add('read','read <file.svg>',(a,ctx)=>{ arity(a,1); const result=ctx.store.read(a[0]); ctx.replace(result.document,a[0],'read'); return [...result.warnings,`read ${a[0]} (${result.document.all().length} elements)`].join('\n'); });
    add('save','save [file.svg]',(a,ctx)=>{ arity(a,0,1); const d=ctx.document, path=a[0]??ctx.path; if (!path) throw new Error('no file path. use save <file.svg>'); ctx.store.save(path,d); ctx.saved(); return `saved to ${path} (${d.all().length} elements)`; });
    add('canvas','canvas [w] [h]',(a,ctx)=>{ arity(a,0,2); const d=ctx.document; if (!a.length) return `canvas ${d.width}x${d.height}`; arity(a,2); const next=d.clone(); next.resize(number(a[0]),number(a[1])); ctx.replace(next,ctx.path,'resize'); return `canvas resized to ${next.width}x${next.height}`; });
    add('create','create <type> <id> [params...] [in <containerId>]',(a,ctx)=>{
      arity(a,2,Infinity); const [type,id,...values]=a; let parent: string|undefined;
      if (values.length>=2 && values.at(-2)==='in') { parent=values.pop(); values.pop(); }
      const shape=ctx.shapes.create(type,id,values);
      return ctx.edit(`${shape.label} created${parent ? ` in g#${parent}`:''}`,d=>d.add(shape.clone(),parent));
    });
    add('delete','delete <id>',(a,ctx)=>{ arity(a,1); return ctx.edit(`${ctx.document.find(a[0]).label} deleted`,d=>d.delete(a[0])); });
    add('move','move <id> <dx> <dy>',(a,ctx)=>{ arity(a,3); const dx=number(a[1]),dy=number(a[2]); return ctx.edit(`${ctx.document.find(a[0]).label} moved by (${dx},${dy})`,d=>d.find(a[0]).move(dx,dy)); });
    add('scale','scale <id> <factor>',(a,ctx)=>{ arity(a,2); const f=number(a[1]); if (f<=0) throw new Error('scale factor must be positive'); return ctx.edit(`${ctx.document.find(a[0]).label} scaled by ${f}`,d=>d.find(a[0]).scale(f)); });
    add('set','set <id> <attr> <value>',(a,ctx)=>{ arity(a,3); return ctx.setAttribute(a[0],a[1],a[2],`${ctx.document.find(a[0]).label} updated: ${a[1]}=${JSON.stringify(a[2])}`); });
    add('group','group <newGid> <id1> [id2...]',(a,ctx)=>{ arity(a,2,Infinity); return ctx.edit(`g#${a[0]} created with ${a.length-1} children`,d=>{ const group=ctx.shapes.create('g',a[0]); if (!(group instanceof Container)) throw new Error('group provider must return a container'); d.group(a[0],a.slice(1),group); }); });
    add('ungroup','ungroup <gid>',(a,ctx)=>{ arity(a,1); return ctx.edit(`g#${a[0]} ungrouped`,d=>d.ungroup(a[0])); });
    add('addto','addto <gid> <id>',(a,ctx)=>{ arity(a,2); return ctx.edit(`${a[1]} moved into g#${a[0]}`,d=>d.addto(a[0],a[1])); });
    for (const name of ['front','back']) add(name,`${name} <id>`,(a,ctx)=>{ arity(a,1); return ctx.edit(`${a[0]} sent to ${name}`,d=>d.order(a[0],name==='front')); });
    add('tree','tree [id]',(a,ctx)=>{ arity(a,0,1); return ctx.tree(a[0]); });
    add('show','show <id>',(a,ctx)=>{ arity(a,1); return ctx.show(a[0]); });
    add('help','help',(a,ctx)=>{ arity(a,0); return ctx.help(); });
    add('undo','undo',(a,ctx)=>{ arity(a,0); return ctx.undo(); });
    add('redo','redo',(a,ctx)=>{ arity(a,0); return ctx.redo(); });
  }
}
