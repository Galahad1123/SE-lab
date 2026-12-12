import { readdirSync } from 'node:fs';

export interface DirectoryEntry {
  readonly name: string;
  readonly directory: boolean;
}

export interface Directory {
  cwd(): string;
  list(path: string): readonly DirectoryEntry[];
}

export class NodeDirectory implements Directory {
  cwd(): string { return process.cwd(); }

  list(path: string): DirectoryEntry[] {
    return readdirSync(path, { withFileTypes: true }).map(entry => ({
      name: entry.name,
      directory: entry.isDirectory(),
    }));
  }
}
