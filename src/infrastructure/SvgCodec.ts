import sax from 'sax';
import { SvgDocument } from '../domain/SvgDocument.ts';
import { ShapeFactory } from '../domain/ShapeFactory.ts';
import { Group } from '../domain/Group.ts';
import type { Shape } from '../domain/Shape.ts';
export class SvgCodec {
  private escape(value: string): string { return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll('\r','&#13;').replaceAll('\n','&#10;').replaceAll('\t','&#9;'); }
  encode(document: SvgDocument): string {
    const render=(s: Shape, depth: number): string=> {
      const indent='  '.repeat(depth), attrs=[['id',s.id],...s.entries()].map(([k,v])=>`${k}="${this.escape(v)}"`).join(' ');
      if (s instanceof Group) return `${indent}<g ${attrs}>\n${s.children.map(c=>render(c,depth+1)).join('')}${indent}</g>\n`;
      return `${indent}<${s.tag} ${attrs}>${this.escape(s.text)}</${s.tag}>\n`;
    };
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${document.width}" height="${document.height}" viewBox="0 0 ${document.width} ${document.height}">\n${document.children.map(s=>render(s,1)).join('')}</svg>\n`;
  }
  decode(xml: string): {document: SvgDocument; warnings: string[]} {
    // First pass reserves every explicit id, including those after unnamed nodes.
    const reserved=new Set<string>(), scan=sax.parser(true);
    scan.ondoctype=()=>{ throw new Error('DOCTYPE is not supported'); };
    scan.onopentag=node=>{ const id=node.attributes.id; if (typeof id==='string') { if (reserved.has(id)) throw new Error(`id already exists: ${id}`); reserved.add(id); } };
    scan.write(xml).close();
    const parser=sax.parser(true), factory=new ShapeFactory(), stack: Shape[]=[];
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
      const shape=factory.create(node.name,id);
      for (const [key,value] of Object.entries(node.attributes)) if (key!=='id' && !(key==='data-kind' && shape instanceof Group)) shape.set(key,String(value));
      const parent=stack.at(-1); if (parent && !(parent instanceof Group)) throw new Error('leaf shape cannot contain elements');
      if (parent instanceof Group) parent.insert(shape); else document!.add(shape);
      stack.push(shape);
    };
    parser.ontext=value=>{ const s=stack.at(-1); if (s) s.appendText(value); else if (value.trim()) throw new Error('unexpected text'); };
    parser.oncdata=parser.ontext;
    parser.onclosetag=()=>{ if (stack.length) stack.pop(); else { rootOpen=false; rootClosed=true; } };
    parser.write(xml).close();
    if (!document || !rootClosed) throw new Error('expected svg root');
    return {document,warnings};
  }
}
