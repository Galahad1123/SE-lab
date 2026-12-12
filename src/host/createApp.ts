import { readFileSync } from 'node:fs';
import { Registry } from '../extensions/Registry.ts';
import { ShapeFactory } from '../domain/ShapeFactory.ts';
import { SvgCodec } from '../infrastructure/SvgCodec.ts';
import { SvgFileStore } from '../infrastructure/SvgFileStore.ts';
import { Runtime } from '../application/Runtime.ts';
import { Cli } from '../cli/Cli.ts';
import type { PluginManifest } from '../public.ts';
import BuiltinShapes from '../plugins/builtin-shapes/index.ts';
import BuiltinCommands from '../plugins/builtin-commands/index.ts';
export interface AppOptions { builtins?: boolean; }
/** Composition root. The loader can call registry.load before CLI use. */
export function createApp(options: AppOptions = {}) {
  const registry=new Registry();
  if (options.builtins !== false) {
    const shapes=JSON.parse(readFileSync(new URL('../plugins/builtin-shapes/package.json',import.meta.url),'utf8')) as PluginManifest;
    const commands=JSON.parse(readFileSync(new URL('../plugins/builtin-commands/package.json',import.meta.url),'utf8')) as PluginManifest;
    for (const [plugin,manifest] of [[new BuiltinShapes(),shapes],[new BuiltinCommands(),commands]] as const) {
      const result=registry.load(plugin,manifest);
      if (!result.ok) throw new Error(result.error);
    }
  }
  const factory=new ShapeFactory(registry);
  const codec=new SvgCodec(factory);
  const store=new SvgFileStore(codec);
  const runtime=new Runtime(registry,factory,store);
  const cli=new Cli(registry,runtime);
  return {registry,factory,codec,runtime,cli};
}
export function createDefaultCli(): Cli { return createApp().cli; }
export function createDefaultCodec(): SvgCodec { return createApp().codec; }
