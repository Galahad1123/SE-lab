import { Shape } from '../../public.ts';

export class BoxText extends Shape {
  readonly tag = 'text';
  protected readonly geometry = ['x', 'y'];
  protected readonly xKeys = ['x'];
  protected readonly yKeys = ['y'];
  private content = '';
  override get text(): string { return this.content; }
  override set(attr: string, value: string): void {
    if (attr === 'text') this.content = value;
    else super.set(attr, value);
  }
  override details(): string { return `${super.details()}\n  text=${JSON.stringify(this.text)}`; }
  clone(): BoxText {
    const copy = this.copyTo(new BoxText(this.id));
    copy.content = this.content;
    return copy;
  }
}
