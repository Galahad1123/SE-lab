import { readFileSync } from 'node:fs';
import { createRequire, findPackageJSON } from 'node:module';
import { isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { moduleResolve } from 'import-meta-resolve';
import type { PluginManifest } from '../public.ts';

export class PluginModule {
  readonly url: URL;
  readonly manifest: PluginManifest;

  private constructor(url: URL) {
    this.url = url;
    const file = findPackageJSON(url);
    if (!file) throw new Error('missing package.json');
    this.manifest = JSON.parse(readFileSync(file, 'utf8'));
  }

  static resolve(base: string, specifier: string): PluginModule | undefined {
    let url: URL;
    try {
      // 本地目录使用 package.json 的 main；包名使用 ESM 的 import 条件并尊重 exports。
      url = isAbsolute(specifier) || specifier.startsWith('.')
        ? pathToFileURL(createRequire(base).resolve(specifier))
        : moduleResolve(specifier, pathToFileURL(base));
    } catch (error) {
      // 只在顶层解析时判定“未找到”。import 中缺少依赖属于该插件加载失败。
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'MODULE_NOT_FOUND' || code === 'ERR_MODULE_NOT_FOUND') return;
      throw error;
    }
    if (url.protocol !== 'file:') throw new Error('expected a plugin package');
    return new PluginModule(url);
  }
}
