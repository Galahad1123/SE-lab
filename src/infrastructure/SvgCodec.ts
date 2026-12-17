import sax from 'sax';
import { SvgDocument } from '../domain/SvgDocument.ts';
import { ShapeFactory } from '../domain/ShapeFactory.ts';
import { Container } from '../domain/Container.ts';
import type { Shape } from '../domain/Shape.ts';
type PendingElement = { tag: string; id: string; attributes: Record<string,string>; text: string; children: Shape[] };
export class SvgCodec {
  private readonly factory: ShapeFactory;
  constructor(factory: ShapeFactory) { this.factory = factory; }
  private escape(value: string): string { return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll('\r','&#13;').replaceAll('\n','&#10;').replaceAll('\t','&#9;'); }
  encode(document: SvgDocument): string {
    document.validate();
    const render=(s: Shape, depth: number): string=> {
      const indent='  '.repeat(depth), attrs=[['id',s.id],...s.serializationEntries()].map(([k,v])=>`${k}="${this.escape(v)}"`).join(' ');
      if (s instanceof Container) return `${indent}<${s.tag} ${attrs}>\n${s.children.map(c=>render(c,depth+1)).join('')}${indent}</${s.tag}>\n`;
      return `${indent}<${s.tag} ${attrs}>${this.escape(s.text)}</${s.tag}>\n`;
    };
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${document.width}" height="${document.height}" viewBox="0 0 ${document.width} ${document.height}">\n${document.children.map(s=>render(s,1)).join('')}</svg>\n`;
  }
  decode(xml: string): {document: SvgDocument; warnings: string[]} {
    const reserved=new Set<string>(), scan=sax.parser(true);
    scan.ondoctype=()=>{ throw new Error('DOCTYPE is not supported'); };
    scan.onopentag=node=>{ const id=node.attributes.id; if (typeof id==='string') { if (reserved.has(id)) throw new Error(`id already exists: ${id}`); reserved.add(id); } };
    scan.write(xml).close();
    const parser = sax.parser(true);
    const stack: { element: PendingElement; shape?: Shape }[] = [];
    let document: SvgDocument | undefined, rootOpen=false, rootClosed=false;
    const warnings: string[]=[];
    parser.onopentag=node=>{
      if (!rootOpen) {
        if (document || node.name!=='svg') throw new Error('expected svg root');
        const attrs=node.attributes;
        const w=Number(attrs.width ?? 800), h=Number(attrs.height ?? 600);
        if (attrs.viewBox && String(attrs.viewBox).trim().split(/[ ,]+/).map(Number).join(' ')!==`0 0 ${w} ${h}`) throw new Error('unsupported viewBox');
        for (const key of Object.keys(attrs)) if (!['xmlns','width','height','viewBox'].includes(key)) throw new Error(`unsupported svg attribute: ${key}`);
        document=new SvgDocument(w,h); rootOpen=true; return;
      }
      let id=String(node.attributes.id ?? '');
      if (!id) { let i=1; while (reserved.has(`${node.name}${i}`)) i++; id=`${node.name}${i}`; reserved.add(id); warnings.push(`warning: assigned id ${id} to unnamed <${node.name}>`); }
      const element: PendingElement = {
        tag: node.name, id,
        attributes: Object.fromEntries(Object.entries(node.attributes).map(([k, v]) => [k, String(v)])),
        text: '', children: [],
      };
      // 沿用 Phase 1 顺序，先检查本节点的类型和属性，再判断父级能否接纳它。
      const shape = this.factory.readOnOpen(element);
      const parent = stack.at(-1)?.shape;
      if (parent && !(parent instanceof Container)) throw new Error('leaf shape cannot contain elements');
      stack.push({ element, shape });
    };
    parser.ontext = value => {
      const current = stack.at(-1);
      if (current?.shape) current.shape.appendText(value);
      else if (current) current.element.text += value;
      else if (value.trim()) throw new Error('unexpected text');
    };
    parser.oncdata = parser.ontext;
    parser.onclosetag = () => {
      const current = stack.pop();
      if (!current) { rootOpen = false; rootClosed = true; return; }
      // 依赖完整子树的提供器到此才执行 read，每个元素只实例化一次。
      const shape = current.shape ?? this.factory.read(current.element);
      const parent = stack.at(-1);
      if (!parent) document!.add(shape);
      else if (parent.shape instanceof Container) parent.shape.insert(shape);
      else parent.element.children.push(shape);
    };
    parser.write(xml).close();
    if (!document || !rootClosed) throw new Error('expected svg root');
    document.validate();
    return {document,warnings};
  }
}
