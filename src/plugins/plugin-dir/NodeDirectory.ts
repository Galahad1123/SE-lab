import { readdirSync } from 'node:fs';
import type { Directory, DirectoryEntry } from './Directory.ts';

export class NodeDirectory implements Directory {
  cwd(): string { return process.cwd(); }

  list(path: string): DirectoryEntry[] {
    return readdirSync(path, { withFileTypes: true }).map(entry => ({
      name: entry.name,
      directory: entry.isDirectory(),
    }));
  }
}
