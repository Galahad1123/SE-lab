import { Container, type EditFeedback, type Shape } from '../../public.ts';
import { BoxRect } from './BoxRect.ts';
import { BoxText } from './BoxText.ts';

export class Box extends Container {
  readonly tag = 'g';
  override get canUngroup(): boolean { return false; }
  override get label(): string { return 'box#' + this.id; }
  override summary(): string { return ('g#' + this.id + ' ' + this.details()).trimEnd(); }
  clone(): Box { return this.copyChildrenTo(new Box(this.id)); }

  override creationSummary(): string {
    return `${this.label} created (${super.label} + ${this.part('rect').label} + ${this.part('label').label})`;
  }

  override moveFeedback(dx: number, dy: number): EditFeedback {
    return { ...super.moveFeedback(dx, dy), undo: `${this.label} moved back by (${-dx},${-dy})` };
  }

  override attributeFeedback(attr: string, value: string): EditFeedback {
    if (attr === 'fill') return { message: `${this.label} fill propagated to ${this.part('rect').id}` };
    if (attr === 'label') {
      return {
        message: `${this.label} label updated: ${JSON.stringify(value)}`,
        undo: `${this.label} label restored: ${JSON.stringify(this.part('label').text)}`,
      };
    }
    return super.attributeFeedback(attr, value);
  }

  static create(id: string, values: readonly string[]): Box {
    if (values.length !== 5) throw new Error('invalid parameters for box');
    const [x, y, width, height, title] = values;
    // 创建接口不传入工厂，子部件只依赖公开的 Shape 契约。
    const rect = new BoxRect(id + '-rect');
    rect.set('x', x);
    rect.set('y', y);
    rect.set('width', width);
    rect.set('height', height);
    rect.set('fill', '#4a90d9');
    const text = new BoxText(id + '-label');
    text.set('x', String(Number(x) + 20));
    text.set('y', String(Number(y) + Number(height) / 2 + 5));
    text.set('text', title);
    const box = new Box(id);
    box.insert(rect);
    box.insert(text);
    return box;
  }

  part(suffix: 'rect' | 'label'): Shape {
    const id = this.id + '-' + suffix;
    const tag = suffix === 'rect' ? 'rect' : 'text';
    const part = this.children.find(child => child.id === id);
    if (!part || part.tag !== tag || part instanceof Container) {
      throw new Error(`box ${this.id} requires ${tag}#${id} as a direct child`);
    }
    return part;
  }

  override validate(): void {
    this.part('rect');
    this.part('label');
  }

  override serializationEntries(): [string, string][] {
    return [...super.serializationEntries(), ['data-kind', 'box']];
  }
}
