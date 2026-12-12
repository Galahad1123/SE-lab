import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeDirectory } from './Directory.ts';
import { DirCommand } from './index.ts';

test('dir sorts each kind deterministically, keeps hidden entries and ignores dot navigation', () => {
  const entries = [
    { name: 'a.svg', directory: false }, { name: 'z', directory: true },
    { name: '.', directory: true }, { name: '..', directory: true },
    { name: '.env', directory: false }, { name: '.hidden', directory: true },
    { name: 'B.svg', directory: false }, { name: 'docs', directory: true },
  ];
  const command = new DirCommand({
    cwd: () => '/work',
    list: path => { assert.equal(path, '/work'); return entries; },
  });
  const expected = '[DIR]  .hidden\n[DIR]  docs\n[DIR]  z\n[FILE]  .env\n[FILE]  B.svg\n[FILE]  a.svg';
  assert.equal(command.execute([]), expected);
  entries.reverse();
  assert.equal(command.execute([]), expected);
  assert.throws(() => command.execute(['elsewhere']), /usage: dir/);
});

test('dir handles empty and inaccessible directories without exposing system errors', () => {
  const empty = new DirCommand({ cwd: () => '/work', list: () => [] });
  assert.equal(empty.execute([]), '(empty directory)');
  const denied = new DirCommand({ cwd: () => '/work', list() { throw new Error('EACCES'); } });
  assert.throws(() => denied.execute([]), { message: 'cannot read directory: /work' });
});

test('NodeDirectory uses the actual working directory and lists only direct children', () => {
  const previous = process.cwd();
  const path = mkdtempSync(join(tmpdir(), 'svg-dir-'));
  try {
    process.chdir(path);
    const command = new DirCommand(new NodeDirectory());
    assert.equal(command.execute([]), '(empty directory)');
    mkdirSync('docs');
    writeFileSync('docs/inside', '');
    writeFileSync('.config', '');
    writeFileSync('a b.svg', '');
    assert.equal(command.execute([]), '[DIR]  docs\n[FILE]  .config\n[FILE]  a b.svg');
  } finally {
    process.chdir(previous);
    rmSync(path, { recursive: true, force: true });
  }
});
