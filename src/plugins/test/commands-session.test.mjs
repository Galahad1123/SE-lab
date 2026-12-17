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
  // 只还原旧 Windows 检出中的样本行尾，CLI 的原始字节不做转换。
  const expected = readFileSync(new URL('commands.expected', import.meta.url), 'utf8');
  assert.deepEqual(cli.stdout, Buffer.from(expected.replaceAll('\r\n', '\n')));
});
