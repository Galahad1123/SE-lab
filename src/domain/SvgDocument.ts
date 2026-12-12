import { Container } from './Container.ts';
import { Shape } from './Shape.ts';
class Root extends Container {
  readonly tag = 'svg';
  clone(): Root { return this.copyChildrenTo(new Root(this.id)); }
}
export class SvgDocument {
  private root = new Root('__root__');
  private w: number;
  private h: number;
  constructor(width = 800, height = 600) { this.w = width; this.h = height; this.resize(width,height); }
  get width(): number { return this.w; }
  get height(): number { return this.h; }
  get children(): readonly Shape[] { return this.root.children; }
  resize(w: number,h: number): void { if (![w,h].every(n => Number.isFinite(n) && n > 0)) throw new Error('canvas dimensions must be positive'); this.w=w; this.h=h; }
  all(): Shape[] { const walk = (s: Shape): Shape[] => [s,...s.children.flatMap(walk)]; return this.children.flatMap(walk); }
  find(id: string): Shape { const shape = this.all().find(s => s.id === id); if (!shape) throw new Error(`no such shape: ${id}`); return shape; }
  container(id?: string): Container { if (id === undefined) return this.root; const s = this.all().find(s => s.id === id); if (!s) throw new Error(`no such container: ${id}`); if (!(s instanceof Container)) throw new Error(`not a container: ${id}`); return s; }
  parent(shape: Shape): Container { const p = [this.root,...this.all()].find(s => s.children.includes(shape)); if (!(p instanceof Container)) throw new Error('orphan shape'); return p; }
  ensureNew(id: string): void { if (this.all().some(s => s.id === id)) throw new Error(`id already exists: ${id}`); }
  add(shape: Shape, parent?: string): void {
    const ids = new Set(this.all().map(s => s.id));
    const visit = (s: Shape): void => {
      if (ids.has(s.id)) throw new Error(`id already exists: ${s.id}`);
      ids.add(s.id); s.validate(); s.children.forEach(visit);
    };
    visit(shape); this.container(parent).insert(shape);
  }
  delete(id: string): void { const s=this.find(id); this.parent(s).remove(s); }
  group(id: string, ids: readonly string[], group: Container): void {
    this.ensureNew(id);
    if (group.id !== id || group.children.length) throw new Error('group requires an empty container');
    if (!ids.length || new Set(ids).size !== ids.length) throw new Error('group requires distinct shapes');
    const selected=ids.map(i=>this.find(i));
    const hasSelected = (s: Shape): boolean => s.children.some(c=>selected.includes(c)||hasSelected(c));
    for (const s of selected) if (hasSelected(s)) throw new Error(`cannot group a container into its own descendant: ${s.id}`);
    const ordered=this.all().filter(s=>selected.includes(s));
    for (const s of ordered) { this.parent(s).remove(s); group.insert(s); }
    this.root.insert(group);
  }
  ungroup(id: string): void {
    const s=this.container(id); const p=this.parent(s);
    if (!s.canUngroup) throw new Error(`cannot ungroup composite shape: ${id}`);
    if (p===this.root) throw new Error(`cannot ungroup top-level container: ${id}`);
    const index=p.children.indexOf(s); p.remove(s);
    [...s.children].forEach((c,i)=>{ s.remove(c); p.insert(c,index+i); });
  }
  addto(gid: string,id: string): void {
    const g=this.container(gid), s=this.find(id);
    const contains=(n: Shape): boolean=> n===g || n.children.some(contains);
    if (contains(s)) throw new Error(`cannot group a container into its own descendant: ${id}`);
    this.parent(s).remove(s); g.insert(s);
  }
  order(id: string, front: boolean): void { const s=this.find(id), p=this.parent(s); p.remove(s); p.insert(s,front ? p.children.length : 0); }
  parentLabel(s: Shape): string { const p=this.parent(s); return p===this.root ? 'svg' : p.label; }
  validate(): void {
    const ids = new Set<string>();
    const visit = (s: Shape): void => {
      if (ids.has(s.id)) throw new Error(`id already exists: ${s.id}`);
      ids.add(s.id); s.validate(); s.children.forEach(visit);
    };
    this.children.forEach(visit);
  }
  clone(): SvgDocument { const d=new SvgDocument(this.w,this.h); d.root=this.root.clone(); return d; }
}
