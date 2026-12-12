import { Tokenizer } from './Tokenizer.ts';
import type { Registry } from '../extensions/Registry.ts';
import type { Runtime } from '../application/Runtime.ts';
/** Dispatch only: no built-in command names or plugin implementations. */
export class Cli {
  private readonly tokenizer = new Tokenizer();
  private readonly registry: Registry;
  private readonly runtime: Runtime;
  constructor(registry: Registry,runtime: Runtime) { this.registry=registry; this.runtime=runtime; }
  execute(line: string): string {
    let output='';
    try {
      const [name,...args]=this.tokenizer.parse(line);
      if (!name) return '';
      const command=this.registry.command(name);
      if (!command) throw new Error(`unknown command: ${name}`);
      if (command.requiresDocument) this.runtime.document;
      const result: unknown=command.execute(args,this.runtime);
      if (typeof result!=='string') {
        if (result && typeof (result as PromiseLike<unknown>).then==='function') Promise.resolve(result).catch(()=>{});
        throw new Error(`invalid command result: ${name}`);
      }
      output=result;
    } catch (error) {
      output=`error: ${error instanceof Error ? error.message.replace(/[\r\n]+/g,' ') : String(error)}`;
    }
    return [output,...this.runtime.drainDiagnostics()].filter(Boolean).join('\n');
  }
}
