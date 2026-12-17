import type { SvgDocument } from '../domain/SvgDocument.ts';
import type { Command } from './Command.ts';
export class Editor {
  private current?: SvgDocument;
  private past: Command[]=[];
  private future: Command[]=[];
  private blocked=true;
  private file?: string;
  get hasDocument(): boolean { return this.current !== undefined; }
  get document(): SvgDocument { if (!this.current) throw new Error("no document. use 'init' or 'read' first"); return this.current; }
  get path(): string | undefined { return this.file; }
  load(document: SvgDocument, path?: string): void { this.current=document; this.file=path; this.barrier(); }
  barrier(): void { this.past=[]; this.future=[]; this.blocked=true; }
  execute(command: Command): string { const next=command.execute(this.document); this.current=next; this.past.push(command); this.future=[]; this.blocked=false; return command.description; }
  undo(): string { this.document; if (this.blocked) throw new Error('undo not allowed after io command'); const c=this.past.at(-1); if (!c) throw new Error('nothing to undo'); this.current=c.undo(); this.past.pop(); this.future.push(c); return c.undoMessage ?? `undone: ${c.description}`; }
  redo(): string { this.document; if (this.blocked) throw new Error('undo not allowed after io command'); const c=this.future.at(-1); if (!c) throw new Error('nothing to redo'); this.current=c.redo(); this.future.pop(); this.past.push(c); return `redone: ${c.description}`; }
}
