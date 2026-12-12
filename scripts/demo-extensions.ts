import { readFileSync } from 'node:fs';
import { createApp } from '../src/host/createApp.ts';
import ProbePlugin from '../test/fixtures/probe-plugin/index.ts';
import type { PluginManifest } from '../src/public.ts';
const app=createApp();
const manifest=JSON.parse(readFileSync(new URL('../test/fixtures/probe-plugin/package.json',import.meta.url),'utf8')) as PluginManifest;
const result=app.registry.load(new ProbePlugin(),manifest);
if (!result.ok) throw new Error(result.error);
for (const line of ['probe-ping','init','create probe-panel p','tree','set p pair-fill red','tree','undo','tree','redo','tree','delete p-left','tree']) {
  console.log('svg> '+line);
  console.log(app.cli.execute(line));
}
