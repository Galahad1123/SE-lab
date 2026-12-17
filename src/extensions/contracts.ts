import type { Shape } from '../domain/Shape.ts';
import type { SvgDocument } from '../domain/SvgDocument.ts';

/** 默认在闭标签时提供完整元素，子图形已全部还原。 */
export interface SvgElement {
  readonly tag: string;
  readonly id: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly text: string;
  readonly children: readonly Shape[];
}
export interface ShapeProvider {
  readonly name: string;
  readonly svgTag: string;
  /** data-kind discriminator; a provider without it is the fallback. */
  readonly svgKind?: string;
  /**
   * 设为 true 时，编解码器在开标签调用一次 read，传入空文本和空子列表。
   * 返回的图形必须能通过初始校验。后续由编解码器按顺序调用 appendText，
   * 通过 Container.insert 挂接已完成的子节点。需要完整子树的提供器应省略此项。
   */
  readonly readOnOpen?: boolean;
  create(id: string, values: readonly string[]): Shape;
  read(element: SvgElement): Shape;
}
export interface ShapeCatalog { shapes(): readonly ShapeProvider[]; }
export interface ShapeCreation { create(type: string, id: string, values?: readonly string[]): Shape; }
/** CLI command, distinct from the internal undoable edit command. */
export interface Command {
  readonly name: string;
  readonly syntax: string;
  readonly requiresDocument: boolean;
  execute(args: readonly string[], context: CommandContext): string;
}
export interface DocumentStore {
  read(path: string): { document: SvgDocument; warnings: string[] };
  save(path: string, document: SvgDocument): void;
}
export type DocumentEventKind = 'init' | 'read' | 'resize' | 'edit' | 'save' | 'undo' | 'redo';
export interface DocumentEvent {
  readonly kind: DocumentEventKind;
  /** Isolated snapshots; mutating them never changes the live editor. */
  readonly before?: SvgDocument;
  readonly document: SvgDocument;
  readonly savedDocument?: SvgDocument;
}
export interface TreeRow {
  readonly document: SvgDocument;
  /** undefined means the root SVG line. */
  readonly shape?: Shape;
  readonly savedDocument?: SvgDocument;
}
export interface TreeDecorator {
  readonly name: string;
  decorate(row: TreeRow): string;
  onEvent?(event: DocumentEvent): void;
}
export interface AttributeContext { readonly document: SvgDocument; readonly shape: Shape; }
export interface AttributeHandler {
  readonly name: string;
  /** Pure predicate; each call receives an isolated document snapshot. */
  handles(context: AttributeContext, attr: string): boolean;
  /** Runs on the transaction draft, never on the live document. */
  apply(context: AttributeContext, attr: string, value: string): void;
}
export interface CommandContext {
  readonly document: SvgDocument;
  readonly path?: string;
  readonly shapes: ShapeCreation;
  readonly store: DocumentStore;
  edit(message: string, action: (draft: SvgDocument) => void, undoMessage?: string): string;
  replace(document: SvgDocument, path: string | undefined, kind: 'init' | 'read' | 'resize'): void;
  saved(): void;
  setAttribute(id: string, attr: string, value: string, message: string, undoMessage?: string): string;
  undo(): string;
  redo(): string;
  tree(id?: string): string;
  show(id: string): string;
  help(): string;
}
export interface Contributions {
  shapes?: readonly string[];
  commands?: readonly string[];
  decorators?: readonly string[];
  attributes?: readonly string[];
}
export interface PluginManifest { readonly name: string; readonly contributes?: Contributions; }
export interface PluginContext {
  registerShape(provider: ShapeProvider): void;
  registerCommand(command: Command): void;
  registerDecorator(decorator: TreeDecorator): void;
  registerAttribute(handler: AttributeHandler): void;
}
export interface Plugin { activate(context: PluginContext, options?: unknown): void; }
export interface PluginLoadResult { readonly ok: boolean; readonly error?: string; }
