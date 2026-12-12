import { Shape } from '../../public.ts';
export class Text extends Shape {
  readonly tag = 'text';
  protected readonly geometry = ['x','y'];
  protected readonly xKeys = ['x'];
  protected readonly yKeys = ['y'];
  private content = '';
  override get text(): string { return this.content; }
  override appendText(value: string): void { this.content+=value; }
  override details(): string { return `${super.details()}\n  text=${JSON.stringify(this.content)}`; }
  override set(attr: string, value: string): void { if (attr === 'text') this.content = value; else super.set(attr,value); }
  clone(): Text { const copy = this.copyTo(new Text(this.id)); copy.set('text',this.content); return copy; }
}
