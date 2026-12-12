import { Shape } from '../../public.ts';
export class Circle extends Shape {
  readonly tag = 'circle';
  protected readonly geometry = ['cx','cy','r'];
  protected readonly xKeys = ['cx'];
  protected readonly yKeys = ['cy'];
  clone(): Circle { return this.copyTo(new Circle(this.id)); }
}
