import { Container } from '../../public.ts';
import type { Shape, ShapeProvider, SvgElement, Plugin, PluginContext } from '../../public.ts';
import { Rect } from './Rect.ts';
import { Circle } from './Circle.ts';
import { Ellipse } from './Ellipse.ts';
import { Line } from './Line.ts';
import { Text } from './Text.ts';
import { Group } from './Group.ts';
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
export default class BuiltinShapes implements Plugin {
  activate(context: PluginContext): void {
    context.registerShape(new BuiltinShapeProvider('rect', Rect, ['x','y','width','height'], 'fill'));
    context.registerShape(new BuiltinShapeProvider('circle', Circle, ['cx','cy','r'], 'fill'));
    context.registerShape(new BuiltinShapeProvider('ellipse', Ellipse, ['cx','cy','rx','ry'], 'fill'));
    context.registerShape(new BuiltinShapeProvider('line', Line, ['x1','y1','x2','y2'], 'stroke'));
    context.registerShape(new BuiltinShapeProvider('text', Text, ['x','y','text']));
    context.registerShape(new BuiltinShapeProvider('g', Group, []));
  }
}
