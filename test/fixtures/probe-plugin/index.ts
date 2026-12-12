/** Contract probe only; not the team's production box/stats/dir/star plugins. */
import { Shape, Container } from '../../../src/public.ts';
import type {
  ShapeProvider, SvgElement, Command, CommandContext, TreeDecorator, TreeRow,
  AttributeHandler, AttributeContext, Plugin, PluginContext,
} from '../../../src/public.ts';

class ProbeRect extends Shape {
  readonly tag='rect';
  protected readonly geometry=['x','y','width','height'];
  protected readonly xKeys=['x'];
  protected readonly yKeys=['y'];
  clone(): ProbeRect { return this.copyTo(new ProbeRect(this.id)); }
}
export class Panel extends Container {
  readonly tag='g';
  override get canUngroup(): boolean { return false; }
  override serializationEntries(): [string,string][] { return [...super.serializationEntries(),['data-kind','probe-panel']]; }
  override validate(): void {
    for (const suffix of ['left','right']) {
      const child=this.children.find(c=>c.id===this.id+'-'+suffix);
      if (!child || child.tag!=='rect') throw new Error('panel requires left and right rectangles');
    }
  }
  clone(): Panel { return this.copyChildrenTo(new Panel(this.id)); }
}
export class PanelProvider implements ShapeProvider {
  readonly name: string='probe-panel';
  readonly svgTag='g';
  readonly svgKind='probe-panel';
  create(id: string,values: readonly string[]): Panel {
    if (values.length) throw new Error('probe-panel takes no parameters');
    const panel=new Panel(id);
    for (const suffix of ['left','right']) {
      const rect=new ProbeRect(id+'-'+suffix);
      rect.set('width','10'); rect.set('height','10'); panel.insert(rect);
    }
    return panel;
  }
  read(element: SvgElement): Panel {
    const panel=new Panel(element.id);
    for (const [key,value] of Object.entries(element.attributes)) if (!['id','data-kind'].includes(key)) panel.set(key,value);
    panel.appendText(element.text);
    element.children.forEach(child=>panel.insert(child));
    panel.validate();
    return panel;
  }
}
export class PingCommand implements Command {
  readonly name: string='probe-ping';
  readonly syntax='probe-ping';
  readonly requiresDocument=false;
  execute(args: readonly string[],_context: CommandContext): string {
    if (args.length) throw new Error('probe-ping takes no parameters');
    return 'pong';
  }
}
export class PanelMarker implements TreeDecorator {
  readonly name: string='probe-label';
  decorate(row: TreeRow): string { return row.shape instanceof Panel ? '(probe)' : ''; }
}
export class PairFill implements AttributeHandler {
  readonly name: string='probe-pair-fill';
  handles(context: AttributeContext,attr: string): boolean { return context.shape instanceof Panel && attr==='pair-fill'; }
  apply(context: AttributeContext,_attr: string,value: string): void {
    for (const suffix of ['left','right']) context.document.find(context.shape.id+'-'+suffix).set('fill',value);
  }
}
export default class ProbePlugin implements Plugin {
  activate(context: PluginContext): void {
    context.registerShape(new PanelProvider());
    context.registerCommand(new PingCommand());
    context.registerDecorator(new PanelMarker());
    context.registerAttribute(new PairFill());
  }
}
