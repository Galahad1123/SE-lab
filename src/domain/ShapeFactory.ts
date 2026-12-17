import { Shape } from './Shape.ts';
import type { ShapeCatalog, ShapeProvider, SvgElement } from '../extensions/contracts.ts';
export class ShapeFactory {
  private readonly catalog: ShapeCatalog;
  constructor(catalog: ShapeCatalog) { this.catalog = catalog; }
  create(type: string, id: string, values: readonly string[] = []): Shape {
    const provider = this.catalog.shapes().find(p => p.name === type);
    if (!provider) throw new Error(`unknown shape type: ${type} (is the plugin loaded?)`);
    return this.check(provider.create(id, values), id);
  }
  readOnOpen(element: SvgElement): Shape | undefined {
    const provider = this.reader(element);
    return provider.readOnOpen === true ? this.check(provider.read(element), element.id) : undefined;
  }
  read(element: SvgElement): Shape {
    return this.check(this.reader(element).read(element), element.id);
  }
  private reader(element: SvgElement): ShapeProvider {
    const candidates = this.catalog.shapes().filter(p => p.svgTag === element.tag);
    const kind = element.attributes['data-kind'];
    const provider = candidates.find(p => p.svgKind !== undefined && p.svgKind === kind)
      ?? candidates.find(p => p.svgKind === undefined);
    if (!provider) throw new Error(`unknown shape type: ${element.tag} (is the plugin loaded?)`);
    return provider;
  }
  private check(shape: unknown, id: string): Shape {
    if (!(shape instanceof Shape) || shape.id !== id) {
      // 同步接口拒绝异步返回值，同时接住 Promise 后续的失败，避免进程退出。
      if (shape && typeof (shape as PromiseLike<unknown>).then === 'function') {
        Promise.resolve(shape).catch(() => {});
      }
      throw new Error(`invalid shape provider result: ${id}`);
    }
    shape.validate();
    return shape;
  }
}
