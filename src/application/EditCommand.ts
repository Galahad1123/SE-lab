import { Command } from './Command.ts';
import type { SvgDocument } from '../domain/SvgDocument.ts';
export class EditCommand extends Command {
  private before?: SvgDocument;
  private after?: SvgDocument;
  readonly description: string;
  override readonly undoMessage?: string;
  private action: (document: SvgDocument) => void;
  constructor(description: string, action: (document: SvgDocument) => void, undoMessage?: string) {
    super();
    this.description = description;
    this.action = action;
    this.undoMessage = undoMessage;
  }
  execute(document: SvgDocument): SvgDocument {
    const working=document.clone(); const result: unknown = this.action(working);
    if (result && typeof (result as PromiseLike<unknown>).then === 'function') { Promise.resolve(result).catch(() => {}); throw new Error('edit must be synchronous'); }
    working.validate();
    this.before=document.clone(); this.after=working.clone(); return this.after.clone();
  }
  undo(): SvgDocument { if (!this.before) throw new Error('command not executed'); return this.before.clone(); }
  redo(): SvgDocument { if (!this.after) throw new Error('command not executed'); return this.after.clone(); }
}
