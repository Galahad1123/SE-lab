import { Shape } from '../../public.ts';
export class Line extends Shape {
  readonly tag = 'line';
  protected readonly geometry = ['x1','y1','x2','y2'];
  protected readonly xKeys = ['x1','x2'];
  protected readonly yKeys = ['y1','y2'];
  clone(): Line { return this.copyTo(new Line(this.id)); }
}
