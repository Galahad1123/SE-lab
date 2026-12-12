import type {
  DocumentEvent, Plugin, PluginContext, Shape, SvgDocument, TreeDecorator, TreeRow,
} from '../../public.ts';

// The root uses undefined just like TreeRow, so no user id is reserved.
type RowId = string | undefined;

function signature(node: SvgDocument | Shape): string {
  const children = node.children.map(child => child.id);
  if ('tag' in node) {
    const attrs = node.serializationEntries().sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    return JSON.stringify([node.tag, attrs, node.text, children]);
  }
  return JSON.stringify([node.width, node.height, children]);
}

export class ModifiedStar implements TreeDecorator {
  readonly name = 'modified-star';
  private readonly baseline = new Map<RowId, string>();
  private readonly dirty = new Set<RowId>();

  private remember(document: SvgDocument): void {
    this.baseline.clear();
    this.baseline.set(undefined, signature(document));
    for (const shape of document.all()) this.baseline.set(shape.id, signature(shape));
  }

  onEvent({ kind, document, savedDocument, before }: DocumentEvent): void {
    this.dirty.clear();
    if (kind === 'init' || kind === 'read' || kind === 'save') {
      this.remember(document);
      return;
    }
    if (!this.baseline.size) this.remember(savedDocument ?? before ?? document);

    // Visit every child before its parent, even if a sibling is already dirty.
    const visit = (node: SvgDocument | Shape): void => {
      const id = 'id' in node ? node.id : undefined;
      const children = node.children;
      children.forEach(visit);
      if (this.baseline.get(id) !== signature(node) || children.some(child => this.dirty.has(child.id))) {
        this.dirty.add(id);
      }
    };
    visit(document);
  }

  decorate({ shape }: TreeRow): string {
    return this.dirty.has(shape?.id) ? '*' : '';
  }
}

export default class ModifiedStarPlugin implements Plugin {
  activate(context: PluginContext): void {
    context.registerDecorator(new ModifiedStar());
  }
}
