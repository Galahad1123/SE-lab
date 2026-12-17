import type { TreeDecorator, TreeRow } from '../../public.ts';
import { Box } from './Box.ts';

export class BoxTypeLabel implements TreeDecorator {
  readonly name = 'box-type-label';
  decorate({ shape }: TreeRow): string { return shape instanceof Box ? '(box)' : ''; }
}
