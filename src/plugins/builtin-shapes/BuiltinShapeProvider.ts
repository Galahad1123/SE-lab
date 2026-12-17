import { Container, type Shape, type ShapeProvider, type SvgElement } from '../../public.ts';

export class BuiltinShapeProvider implements ShapeProvider {
  readonly readOnOpen = true;
  readonly name: string;
  readonly svgTag: string;
  private readonly ctor: new(id: string) => Shape;
  private readonly params: readonly string[];
  private readonly optional?: string;
  constructor(name: string, ctor: new(id: string) => Shape, params: readonly string[], optional?: string) {
    this.name=name; this.svgTag=name; this.ctor=ctor; this.params=params; this.optional=optional;
  }
  create(id: string, values: readonly string[]): Shape {
    if (values.length < this.params.length || values.length > this.params.length + (this.optional ? 1 : 0)) throw new Error(`invalid parameters for ${this.name}`);
    const shape = new this.ctor(id);
    this.params.forEach((key,i) => shape.set(key,values[i]));
    if (this.optional && values.length > this.params.length) shape.set(this.optional, values.at(-1)!);
    return shape;
  }
  read(element: SvgElement): Shape {
    const shape = new this.ctor(element.id);
    for (const [key,value] of Object.entries(element.attributes)) {
      if (key !== 'id' && !(key === 'data-kind' && shape instanceof Container)) shape.set(key,value);
    }
    shape.appendText(element.text);
    if (shape instanceof Container) for (const child of element.children) shape.insert(child);
    else if (element.children.length) throw new Error('leaf shape cannot contain elements');
    return shape;
  }
}
