import type { Command, Plugin, PluginContext } from '../../public.ts';
import { NodeDirectory, type Directory, type DirectoryEntry } from './Directory.ts';

export class DirCommand implements Command {
  readonly name = 'dir';
  readonly syntax = 'dir';
  readonly requiresDocument = false;
  private readonly directory: Directory;

  constructor(directory: Directory) { this.directory = directory; }

  execute(args: readonly string[]): string {
    if (args.length) throw new Error('usage: dir');
    let path = '.';
    let entries: readonly DirectoryEntry[];
    try {
      path = this.directory.cwd();
      entries = this.directory.list(path);
    } catch {
      throw new Error(`cannot read directory: ${path}`);
    }
    const items = entries.filter(item => item.name !== '.' && item.name !== '..');
    if (!items.length) return '(empty directory)';
    items.sort((a, b) => {
      if (a.directory !== b.directory) return a.directory ? -1 : 1;
      return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
    });
    return items.map(item => `${item.directory ? '[DIR]' : '[FILE]'}  ${item.name}`).join('\n');
  }
}

export default class DirPlugin implements Plugin {
  activate(context: PluginContext): void {
    context.registerCommand(new DirCommand(new NodeDirectory()));
  }
}
