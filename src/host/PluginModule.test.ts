import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const entry = resolve(import.meta.dirname, '../main.ts');

for (const flags of [[], ['--conditions=demo'], ['--no-experimental-require-module']]) {
  test('配置装配与原生 import 选择同一入口 ' + (flags.join(' ') || '默认条件'), t => {
    const base = mkdtempSync(join(tmpdir(), 'svg-conditions-'));
    t.after(() => rmSync(base, { recursive: true, force: true }));
    const pkg = join(base, 'node_modules', 'probe');
    mkdirSync(pkg, { recursive: true });
    const targets = { demo: './demo.js', 'module-sync': './sync.js', default: './fallback.js' };
    writeFileSync(join(pkg, 'package.json'), JSON.stringify({
      name: 'probe', type: 'module', exports: targets, contributes: { commands: ['which'] },
    }));
    for (const [name, file] of Object.entries(targets)) {
      writeFileSync(join(pkg, file), [
        'export const selected = ' + JSON.stringify(name),
        'export default class { activate(ctx) { ctx.registerCommand(new class {',
        '  name = "which"; syntax = "which"; requiresDocument = false;',
        '  execute() { return selected; }',
        '}) } }',
      ].join('\n'));
    }

    // 让同一个 Node 进程版本按同样的启动参数解析包，避免在用例中再写一份条件选择逻辑。
    const config = join(base, 'plugins.json');
    writeFileSync(config, JSON.stringify({ plugins: [{ module: 'probe' }] }));
    const probe = join(base, 'native.mjs');
    writeFileSync(probe, 'import { selected } from "probe"; console.log(selected)');
    const options = { encoding: 'utf8', timeout: 15000 } as const;
    const expected = execFileSync(process.execPath, [...flags, probe], options);
    const output = execFileSync(process.execPath, [...flags, entry, '--config', config], { ...options, input: 'which\n' });
    assert.equal(output, "svg-editor 0.1 — type 'help' for commands\n" + expected);
  });
}
