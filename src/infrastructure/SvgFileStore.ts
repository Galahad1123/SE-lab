import { readFileSync, writeFileSync } from 'node:fs';
import { SvgCodec } from './SvgCodec.ts';
import type { SvgDocument } from '../domain/SvgDocument.ts';
export class SvgFileStore {
  private readonly codec: SvgCodec;
  constructor(codec: SvgCodec) { this.codec=codec; }
  read(path: string): ReturnType<SvgCodec['decode']> { let xml: string; try { xml=readFileSync(path,'utf8'); } catch { throw new Error(`cannot read file: ${path}`); } return this.codec.decode(xml); }
  save(path: string, document: SvgDocument): void { const xml=this.codec.encode(document); try { writeFileSync(path,xml,'utf8'); } catch { throw new Error(`cannot write file: ${path}`); } }
}
