import type { Command, CommandContext } from '../../public.ts';

export class BuiltinCommand implements Command {
  readonly name: string;
  readonly syntax: string;
  readonly requiresDocument: boolean;
  private readonly run: (args: readonly string[],context: CommandContext)=>string;
  constructor(name: string,syntax: string,run: (args: readonly string[],context: CommandContext)=>string,requiresDocument: boolean) {
    this.name=name; this.syntax=syntax; this.run=run; this.requiresDocument=requiresDocument;
  }
  execute(args: readonly string[],context: CommandContext): string { return this.run(args,context); }
}
