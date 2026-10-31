import { Shape } from './Shape.ts';
export class Group extends Shape {
  readonly tag = 'g';
  protected readonly geometry = [];
  protected readonly xKeys = [];
  protected readonly yKeys = [];
  private items: Shape[] = [];
  override get children(): readonly Shape[] { return this.items; }
  insert(shape: Shape, index = this.items.length): void { this.items.splice(index, 0, shape); }
  remove(shape: Shape): void { const i = this.items.indexOf(shape); if (i < 0) throw new Error('shape is not a child'); this.items.splice(i, 1); }
  override move(dx: number, dy: number): void { for (const child of this.items) child.move(dx,dy); }
  override scale(factor: number): void { for (const child of this.items) child.scale(factor); }
  clone(): Group { const copy = this.copyTo(new Group(this.id)); for (const child of this.items) copy.insert(child.clone()); return copy; }
}
