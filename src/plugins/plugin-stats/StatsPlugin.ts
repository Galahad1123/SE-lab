import type { Plugin, PluginContext } from '../../public.ts';
import { StatsCommand } from './StatsCommand.ts';

export default class StatsPlugin implements Plugin {
  activate(context: PluginContext): void {
    context.registerCommand(new StatsCommand());
  }
}
