import { Shape } from '../../public.ts';
export class Ellipse extends Shape {
  readonly tag = 'ellipse';
  protected readonly geometry = ['cx','cy','rx','ry'];
  protected readonly xKeys = ['cx'];
  protected readonly yKeys = ['cy'];
  clone(): Ellipse { return this.copyTo(new Ellipse(this.id)); }
}
