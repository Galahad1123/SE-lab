import { Shape } from './Shape.ts';
import { Rect } from './Rect.ts';
import { Circle } from './Circle.ts';
import { Ellipse } from './Ellipse.ts';
import { Line } from './Line.ts';
import { Text } from './Text.ts';
import { Group } from './Group.ts';
export class ShapeFactory {
  private readonly types = new Map<string, {ctor: new(id: string) => Shape; params: string[]; optional?: string}>([
    ['rect',{ctor: Rect, params:['x','y','width','height'],optional:'fill'}],
    ['circle',{ctor: Circle,params:['cx','cy','r'],optional:'fill'}],
    ['ellipse',{ctor: Ellipse,params:['cx','cy','rx','ry'],optional:'fill'}],
    ['line',{ctor: Line,params:['x1','y1','x2','y2'],optional:'stroke'}],
    ['text',{ctor: Text,params:['x','y','text']}], ['g',{ctor: Group,params:[]}]
  ]);
  create(type: string, id: string, values?: string[]): Shape {
    const spec = this.types.get(type);
    if (!spec) throw new Error(`unknown shape type: ${type} (is the plugin loaded?)`);
    const shape = new spec.ctor(id);
    if (values) {
      if (values.length < spec.params.length || values.length > spec.params.length + (spec.optional ? 1 : 0)) throw new Error(`invalid parameters for ${type}`);
      spec.params.forEach((key,i) => shape.set(key,values[i]));
      if (spec.optional && values.length > spec.params.length) shape.set(spec.optional,values.at(-1)!);
    }
    return shape;
  }
}
