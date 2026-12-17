import type { Plugin, PluginContext } from '../../public.ts';
import { DirCommand } from './DirCommand.ts';
import { NodeDirectory } from './NodeDirectory.ts';

export default class DirPlugin implements Plugin {
  activate(context: PluginContext): void {
    context.registerCommand(new DirCommand(new NodeDirectory()));
  }
}
