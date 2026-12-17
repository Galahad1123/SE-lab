import type { AttributeHandler, Command, Contributions, Plugin, PluginContext, PluginLoadResult, PluginManifest, ShapeProvider, TreeDecorator } from './contracts.ts';

type Entries = { shapes: ShapeProvider; commands: Command; decorators: TreeDecorator; attributes: AttributeHandler };
type Category = keyof Entries;
const categories: readonly Category[] = ['shapes', 'commands', 'decorators', 'attributes'];
const message = (error: unknown): string => (error instanceof Error ? error.message : String(error)).replace(/[\r\n]+/g, ' ');

/** Shared atomic registration path for code and configuration assembly. */
export class Registry {
  private entries: { [K in Category]: Map<string, Entries[K]> } = {
    shapes: new Map(), commands: new Map(), decorators: new Map(), attributes: new Map(),
  };
  shapes(): readonly ShapeProvider[] { return [...this.entries.shapes.values()]; }
  commands(): readonly Command[] { return [...this.entries.commands.values()]; }
  decorators(): readonly TreeDecorator[] { return [...this.entries.decorators.values()]; }
  attributes(): readonly AttributeHandler[] { return [...this.entries.attributes.values()]; }
  command(name: string): Command | undefined { return this.entries.commands.get(name); }

  load(plugin: Plugin, manifest: PluginManifest, options?: unknown): PluginLoadResult {
    const staged = new Registry();
    let open = true;
    let failure: string | undefined;
    const reject = (reason: string): never => { failure ??= reason; throw new Error(reason); };
    const register = <K extends Category>(category: K, entry: Entries[K]): void => {
      if (!open) throw new Error('plugin registration is closed');
      if (!entry || Object.getPrototypeOf(entry) === Object.prototype || Object.getPrototypeOf(entry) === null || typeof entry.name !== 'string' || !entry.name || /\s/.test(entry.name)) reject(`invalid extension: ${category}`);
      const methods: Record<Category, string[]> = { shapes: ['create', 'read'], commands: ['execute'], decorators: ['decorate'], attributes: ['handles', 'apply'] };
      for (const method of methods[category]) if (typeof (entry as unknown as Record<string, unknown>)[method] !== 'function') reject(`invalid extension: ${category}/${entry.name}`);
      if (this.entries[category].has(entry.name) || staged.entries[category].has(entry.name)) reject(`error: duplicate registration: ${category}/${entry.name}`);
      if (category === 'commands') {
        const command = entry as Command;
        if (typeof command.syntax !== 'string' || typeof command.requiresDocument !== 'boolean') reject(`invalid extension: commands/${entry.name}`);
      }
      if (category === 'shapes') {
        const provider = entry as ShapeProvider;
        if (provider.readOnOpen !== undefined && typeof provider.readOnOpen !== 'boolean') reject(`invalid extension: shapes/${entry.name}`);
        if (typeof provider.svgTag !== 'string' || !provider.svgTag || (provider.svgKind !== undefined && (typeof provider.svgKind !== 'string' || !provider.svgKind))) reject(`invalid extension: shapes/${entry.name}`);
        if ([...this.shapes(), ...staged.shapes()].some(p => p.svgTag === provider.svgTag && p.svgKind === provider.svgKind)) reject(`duplicate SVG reader: ${provider.svgTag}/${provider.svgKind ?? ''}`);
      }
      if (category === 'decorators') {
        const decorator = entry as TreeDecorator;
        if (decorator.onEvent !== undefined && typeof decorator.onEvent !== 'function') reject(`invalid extension: decorators/${entry.name}`);
      }
      staged.entries[category].set(entry.name, entry);
    };
    const context: PluginContext = {
      registerShape: p => register('shapes', p), registerCommand: p => register('commands', p),
      registerDecorator: p => register('decorators', p), registerAttribute: p => register('attributes', p),
    };
    try {
      if (!manifest || typeof manifest.name !== 'string' || !manifest.name) throw new Error('invalid plugin manifest');
      const { contributes: declared = {} } = manifest;
      if (!declared || typeof declared !== 'object' || Array.isArray(declared) || Object.keys(declared).some(k => !categories.includes(k as Category))) throw new Error('invalid plugin manifest');
      for (const category of categories) {
        const names = declared[category] === undefined ? [] : declared[category];
        if (!Array.isArray(names) || names.some(n => typeof n !== 'string' || !n || /\s/.test(n)) || new Set(names).size !== names.length) throw new Error('invalid plugin manifest');
      }
      if (!plugin || typeof plugin.activate !== 'function') throw new Error('invalid plugin activate');
      const result: unknown = plugin.activate(context, options);
      if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
        Promise.resolve(result).catch(() => {});
        throw new Error('activate must be synchronous');
      }
      if (failure) throw new Error(failure);
      const actual: Contributions = Object.fromEntries(categories.map(c => [c, [...staged.entries[c].keys()]]));
      if (categories.some(c => JSON.stringify([...(declared[c] ?? [])].sort()) !== JSON.stringify([...(actual[c] ?? [])].sort()))) {
        const summarize = (value: Contributions): string => categories.map(c => `${c}=[${[...(value[c] ?? [])].sort().join(',')}]`).join('; ');
        return { ok: false, error: `error: plugin manifest mismatch: ${manifest.name} (declared: ${summarize(declared)}, registered: ${summarize(actual)})` };
      }
      for (const category of categories) for (const [name, entry] of staged.entries[category]) {
        (this.entries[category] as Map<string, Entries[Category]>).set(name, entry);
      }
      return { ok: true };
    } catch (error) {
      const reason = failure ?? message(error);
      return { ok: false, error: reason.startsWith('error: duplicate registration:') ? reason : `error: plugin failed to activate: ${manifest?.name ?? '<unnamed>'} (${reason})` };
    } finally { open = false; }
  }
}
