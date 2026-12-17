export interface DirectoryEntry {
  readonly name: string;
  readonly directory: boolean;
}

export interface Directory {
  cwd(): string;
  list(path: string): readonly DirectoryEntry[];
}

// 保留原有的适配器导入路径。
export { NodeDirectory } from './NodeDirectory.ts';
