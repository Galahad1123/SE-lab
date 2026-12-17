import type { AttributeContext, AttributeHandler } from '../../public.ts';
import { Box } from './Box.ts';

export class BoxAttributes implements AttributeHandler {
  readonly name = 'box-attributes';

  handles({ shape }: AttributeContext, attr: string): boolean {
    return shape instanceof Box && (attr === 'fill' || attr === 'label');
  }

  apply({ shape }: AttributeContext, attr: string, value: string): void {
    if (!(shape instanceof Box)) throw new Error('expected a box');
    if (attr === 'fill') shape.part('rect').set('fill', value);
    else if (attr === 'label') shape.part('label').set('text', value);
    else throw new Error('unknown box attribute: ' + attr);
  }
}
