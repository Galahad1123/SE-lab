import type { ShapeProvider, SvgElement } from '../../public.ts';
import { Box } from './Box.ts';

export class BoxProvider implements ShapeProvider {
  readonly name = 'box';
  readonly svgTag = 'g';
  readonly svgKind = 'box';

  create(id: string, values: readonly string[]): Box {
    return Box.create(id, values);
  }

  read(element: SvgElement): Box {
    const box = new Box(element.id);
    for (const [key, value] of Object.entries(element.attributes)) {
      if (key !== 'id' && key !== 'data-kind') box.set(key, value);
    }
    box.appendText(element.text);
    for (const child of element.children) box.insert(child);
    box.validate();
    return box;
  }
}
