import { Container, type Command, type CommandContext, type Plugin, type PluginContext } from '../../public.ts';

export class StatsCommand implements Command {
  readonly name = 'stats';
  readonly syntax = 'stats';
  readonly requiresDocument = true;

  execute(args: readonly string[], context: Pick<CommandContext, 'document'>): string {
    if (args.length) throw new Error('usage: stats');
    const counts = new Map<string, number>();
    let containers = 0;
    let total = 0;
    for (const shape of context.document.all()) {
      if (shape instanceof Container) {
        containers++;
      } else {
        counts.set(shape.tag, (counts.get(shape.tag) ?? 0) + 1);
        total++;
      }
    }
    const parts = Array.from(counts, ([type, count]) => `${type}: ${count}`);
    return [...parts, `(total ${total}, containers ${containers})`].join('  ');
  }
}

export default class StatsPlugin implements Plugin {
  activate(context: PluginContext): void {
    context.registerCommand(new StatsCommand());
  }
}
