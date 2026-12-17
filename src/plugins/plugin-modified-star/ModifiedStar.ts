import type { DocumentEvent, Shape, SvgDocument, TreeDecorator, TreeRow } from '../../public.ts';

// 与 TreeRow 保持一致，根节点使用 undefined，不占用图形 id。
type RowId = string | undefined;

export class ModifiedStar implements TreeDecorator {
  readonly name = 'modified-star';
  private readonly baseline = new Map<RowId, string>();
  private readonly dirty = new Set<RowId>();

  private signature(node: SvgDocument | Shape): string {
    const children = node.children.map(child => child.id);
    if ('tag' in node) {
      const attrs = node.serializationEntries().sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
      return JSON.stringify([node.tag, attrs, node.text, children]);
    }
    return JSON.stringify([node.width, node.height, children]);
  }

  private remember(document: SvgDocument): void {
    this.baseline.clear();
    this.baseline.set(undefined, this.signature(document));
    for (const shape of document.all()) this.baseline.set(shape.id, this.signature(shape));
  }

  onEvent({ kind, document, savedDocument, before }: DocumentEvent): void {
    this.dirty.clear();
    if (kind === 'init' || kind === 'read' || kind === 'save') {
      this.remember(document);
      return;
    }
    if (!this.baseline.size) this.remember(savedDocument ?? before ?? document);

    // 先遍历全部子节点，再向父节点传播变化，避免漏掉其他分支。
    const visit = (node: SvgDocument | Shape): void => {
      const id = 'id' in node ? node.id : undefined;
      const children = node.children;
      children.forEach(visit);
      if (this.baseline.get(id) !== this.signature(node) || children.some(child => this.dirty.has(child.id))) {
        this.dirty.add(id);
      }
    };
    visit(document);
  }

  decorate({ shape }: TreeRow): string {
    return this.dirty.has(shape?.id) ? '*' : '';
  }
}
