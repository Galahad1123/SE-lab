import { Shape } from './Shape.ts';

/** Generic composite abstraction. Concrete container types belong to plugins. */
export abstract class Container extends Shape {
  protected readonly geometry: readonly string[] = [];
  protected readonly xKeys: readonly string[] = [];
  protected readonly yKeys: readonly string[] = [];
  private items: Shape[] = [];
  override get children(): readonly Shape[] { return [...this.items]; }
  get canUngroup(): boolean { return true; }
  insert(shape: Shape, index = this.items.length): void { this.items.splice(index, 0, shape); }
  remove(shape: Shape): void { const i = this.items.indexOf(shape); if (i < 0) throw new Error('shape is not a child'); this.items.splice(i, 1); }
  override move(dx: number, dy: number): void { for (const child of this.items) child.move(dx, dy); }
  override scale(factor: number): void { for (const child of this.items) child.scale(factor); }
  protected copyChildrenTo<T extends Container>(copy: T): T {
    this.copyTo(copy);
    for (const child of this.items) copy.insert(child.clone());
    return copy;
  }
}
