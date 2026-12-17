import type { SvgDocument } from '../domain/SvgDocument.ts';
export abstract class Command {
  abstract execute(document: SvgDocument): SvgDocument;
  abstract undo(): SvgDocument;
  abstract redo(): SvgDocument;
  abstract get description(): string;
  readonly undoMessage?: string;
}
