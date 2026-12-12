import { createInterface } from 'node:readline';
import { createApp } from './host/createApp.ts';
import StatsPlugin from './plugins/plugin-stats/index.ts';
import statsManifest from './plugins/plugin-stats/package.json' with { type: 'json' };
import DirPlugin from './plugins/plugin-dir/index.ts';
import dirManifest from './plugins/plugin-dir/package.json' with { type: 'json' };
import BoxPlugin from './plugins/plugin-box/index.ts';
import boxManifest from './plugins/plugin-box/package.json' with { type: 'json' };
import ModifiedStarPlugin from './plugins/plugin-modified-star/index.ts';
import starManifest from './plugins/plugin-modified-star/package.json' with { type: 'json' };

const { cli, registry } = createApp();
if (process.argv.includes('--plugins')) {
  for (const [plugin, manifest] of [
    [new StatsPlugin(), statsManifest],
    [new DirPlugin(), dirManifest],
    [new BoxPlugin(), boxManifest],
    [new ModifiedStarPlugin(), starManifest],
  ] as const) {
    const result = registry.load(plugin, manifest);
    if (!result.ok) console.log(result.error);
  }
}
const input=createInterface({input:process.stdin,output:process.stdout,terminal:!!process.stdin.isTTY});
console.log("svg-editor 0.1 — type 'help' for commands");
if (process.stdin.isTTY) input.setPrompt('svg> ');
if (process.stdin.isTTY) input.prompt();
input.on('line',line=>{ const output=cli.execute(line); if (output) console.log(output); if (process.stdin.isTTY) input.prompt(); });
