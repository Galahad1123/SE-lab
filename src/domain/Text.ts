import { Shape } from './Shape.ts';
export class Text extends Shape {
  readonly tag = 'text';
  protected readonly geometry = ['x','y'];
  protected readonly xKeys = ['x'];
  protected readonly yKeys = ['y'];
  private content = '';
  override get text(): string { return this.content; }
  override set(attr: string, value: string): void { if (attr === 'text') this.content = value; else super.set(attr,value); }
  clone(): Text { const copy = this.copyTo(new Text(this.id)); copy.set('text',this.content); return copy; }
}
