import { Shape } from '../../public.ts';

export class BoxRect extends Shape {
  readonly tag = 'rect';
  protected readonly geometry = ['x', 'y', 'width', 'height'];
  protected readonly xKeys = ['x'];
  protected readonly yKeys = ['y'];
  clone(): BoxRect { return this.copyTo(new BoxRect(this.id)); }
}
