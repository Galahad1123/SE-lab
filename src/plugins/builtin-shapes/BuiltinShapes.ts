import type { Plugin, PluginContext } from '../../public.ts';
import { BuiltinShapeProvider } from './BuiltinShapeProvider.ts';
import { Rect } from './Rect.ts';
import { Circle } from './Circle.ts';
import { Ellipse } from './Ellipse.ts';
import { Line } from './Line.ts';
import { Text } from './Text.ts';
import { Group } from './Group.ts';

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
