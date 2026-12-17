import { Editor } from './Editor.ts';
import { EditCommand } from './EditCommand.ts';
import { TreeFormatter } from '../cli/TreeFormatter.ts';
import type { SvgDocument } from '../domain/SvgDocument.ts';
import type { ShapeCreation, CommandContext, DocumentStore, DocumentEventKind } from '../extensions/contracts.ts';
import type { Registry } from '../extensions/Registry.ts';

function syncVoid(result: unknown, operation: string): void {
  if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
    Promise.resolve(result).catch(() => {});
    throw new Error(`${operation} must be synchronous`);
  }
}
export class Runtime implements CommandContext {
  private readonly editor = new Editor();
  private readonly registry: Registry;
  private readonly formatter = new TreeFormatter();
  private baseline?: SvgDocument;
  private diagnostics: string[] = [];
  readonly shapes: ShapeCreation;
  readonly store: DocumentStore;
  constructor(registry: Registry, shapes: ShapeCreation, store: DocumentStore) {
    this.registry=registry; this.shapes=shapes; this.store=store;
  }
  get document(): SvgDocument { return this.editor.document.clone(); }
  get path(): string | undefined { return this.editor.path; }
  private snapshot(): SvgDocument | undefined { return this.editor.hasDocument ? this.document : undefined; }
  private notify(kind: DocumentEventKind, before?: SvgDocument): void {
    for (const decorator of this.registry.decorators()) {
      try {
        syncVoid(decorator.onEvent?.({kind,before:before?.clone(),document:this.document,savedDocument:this.baseline?.clone()}), 'onEvent');
      } catch (error) { this.report(decorator.name,error); }
    }
  }
  private report(name: string,error: unknown): void {
    const reason=(error instanceof Error ? error.message : String(error)).replace(/[\r\n]+/g,' ');
    this.diagnostics.push(`error: decorator failed: ${name} (${reason})`);
  }
  drainDiagnostics(): string[] { const result=this.diagnostics; this.diagnostics=[]; return result; }
  replace(document: SvgDocument,path: string | undefined,kind: 'init' | 'read' | 'resize'): void {
    document.validate();
    const before=this.snapshot();
    this.editor.load(document.clone(),path);
    if (kind==='init') this.baseline=undefined;
    if (kind==='read') this.baseline=document.clone();
    this.notify(kind,before);
  }
  saved(): void {
    const before=this.document;
    this.editor.barrier(); this.baseline=this.document;
    this.notify('save',before);
  }
  edit(message: string,action: (draft: SvgDocument)=>void,undoMessage?: string): string {
    const before=this.document;
    const result=this.editor.execute(new EditCommand(message,action,undoMessage));
    this.notify('edit',before);
    return result;
  }
  setAttribute(id: string,attr: string,value: string,message: string,undoMessage?: string): string {
    this.document.find(id);
    const matches=this.registry.attributes().filter(handler=>{
      const document=this.document;
      const matches: unknown=handler.handles({document,shape:document.find(id)},attr);
      syncVoid(matches,'handles');
      if (typeof matches!=='boolean') throw new Error(`invalid attribute predicate: ${handler.name}`);
      return matches;
    });
    if (matches.length>1) throw new Error(`ambiguous attribute handler: ${id}/${attr}`);
    return this.edit(message,draft=>{
      if (matches.length) syncVoid(matches[0].apply({document:draft,shape:draft.find(id)},attr,value),'apply');
      else draft.find(id).set(attr,value);
    },undoMessage);
  }
  undo(): string { const before=this.document; const result=this.editor.undo(); this.notify('undo',before); return result; }
  redo(): string { const before=this.document; const result=this.editor.redo(); this.notify('redo',before); return result; }
  tree(id?: string): string {
    return this.formatter.tree(this.document,id,(shapeId?: string)=>{
      const tags: string[]=[];
      for (const decorator of this.registry.decorators()) {
        try {
          const document=this.document;
          const tag=decorator.decorate({document,shape:shapeId===undefined?undefined:document.find(shapeId),savedDocument:this.baseline?.clone()});
          if (typeof tag!=='string' || /[\r\n]/.test(tag)) { syncVoid(tag,'decorate'); throw new Error('decorate must return a single-line string'); }
          if (tag) tags.push(tag);
        } catch (error) { this.report(decorator.name,error); }
      }
      return tags.length ? ' '+tags.join(' ') : '';
    });
  }
  show(id: string): string { return this.formatter.show(this.document,id); }
  help(): string { return this.registry.commands().map(command=>command.syntax).join('\n'); }
}
