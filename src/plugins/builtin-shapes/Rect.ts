import { Shape } from '../../public.ts';
export class Rect extends Shape {
  readonly tag = 'rect';
  protected readonly geometry = ['x','y','width','height'];
  protected readonly xKeys = ['x'];
  protected readonly yKeys = ['y'];
  clone(): Rect { return this.copyTo(new Rect(this.id)); }
}
