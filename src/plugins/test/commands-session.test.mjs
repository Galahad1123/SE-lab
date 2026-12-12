import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

test('CLI lists a fixed directory before and after editing', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'svg-commands-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const name of ['docs', 'plugins']) mkdirSync(join(cwd, name));
  for (const name of ['.dot', 'demo.svg']) writeFileSync(join(cwd, name), '');
  const entry = fileURLToPath(new URL('../../main.ts', import.meta.url));
  const input = readFileSync(new URL('commands.txt', import.meta.url));
  const cli = spawnSync(process.execPath, [entry, '--plugins'], { cwd, input });
  assert.equal(cli.status, 0, cli.stderr.toString());
  assert.deepEqual(cli.stdout, readFileSync(new URL('commands.expected', import.meta.url)));
});
