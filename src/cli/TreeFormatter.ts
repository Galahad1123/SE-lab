import type { Shape } from '../domain/Shape.ts';
import type { SvgDocument } from '../domain/SvgDocument.ts';
export class TreeFormatter {
  tree(document: SvgDocument,id?: string, suffix: (id?: string)=>string = ()=>''): string {
    const lines: string[]=[];
    const walk=(s: Shape,prefix: string,connector: string): void=>{ lines.push(prefix+connector+s.summary()+suffix(s.id)); const next=prefix+(connector ? connector==='└── ' ? '    ' : '│   ' : ''); s.children.forEach((c,i)=>walk(c,next,i===s.children.length-1?'└── ':'├── ')); };
    if (id!==undefined) walk(document.find(id),'','');
    else { lines.push(`svg (${document.width}x${document.height})`+suffix()); document.children.forEach((s,i)=>walk(s,'',i===document.children.length-1?'└── ':'├── ')); }
    return lines.join('\n');
  }
  show(document: SvgDocument,id: string): string { const s=document.find(id); return `${s.label}  parent=${document.parentLabel(s)}\n  ${s.details()}`; }
}
