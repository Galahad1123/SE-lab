import { readFileSync, statSync } from 'node:fs';
import { createRequire, findPackageJSON, registerHooks } from 'node:module';
import { dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { moduleResolve } from 'import-meta-resolve';
import type { PluginManifest } from '../public.ts';

export class PluginModule {
  readonly url: URL;
  readonly manifest: PluginManifest;

  private constructor(url: URL, manifest: string) {
    this.url = url;
    this.manifest = JSON.parse(readFileSync(manifest, 'utf8'));
  }

  private static requireManifest(file: string | undefined): string {
    if (!file || !statSync(file, { throwIfNoEntry: false })?.isFile()) throw new Error('missing package.json');
    return file;
  }

  private static importConditions(): Set<string> {
    // 向 Node 查询本次启动的 ESM 条件，涵盖 module-sync、--conditions 等选项。
    // 只在同步解析内置模块的这一步临时挂钩，实际导入插件前就解除。
    const conditions = new Set<string>();
    const hook = registerHooks({
      resolve(specifier, context, next) {
        if (specifier !== 'node:module' || context.parentURL !== import.meta.url) return next(specifier, context);
        for (const condition of context.conditions) conditions.add(condition);
        return { url: specifier, shortCircuit: true };
      },
    });
    try {
      import.meta.resolve('node:module');
      return conditions;
    } finally {
      hook.deregister();
    }
  }

  static resolve(base: string, specifier: string): PluginModule | undefined {
    try {
      if (isAbsolute(specifier) || specifier.startsWith('.')) {
        const path = resolve(dirname(base), specifier);
        const local = createRequire(base);
        // 目录先确定包边界，再解析 main。不能借用父目录或 dist 内的清单。
        if (statSync(path, { throwIfNoEntry: false })?.isDirectory()) {
          const manifest = this.requireManifest(join(path, 'package.json'));
          return new PluginModule(pathToFileURL(local.resolve(path + sep)), manifest);
        }
        const entry = local.resolve(specifier);
        return new PluginModule(pathToFileURL(entry), this.requireManifest(join(dirname(entry), 'package.json')));
      }

      // 入口按 ESM import 条件解析，清单按原包名定位，允许 exports 隐藏 package.json。
      const parent = pathToFileURL(base);
      const url = moduleResolve(specifier, parent, this.importConditions());
      if (url.protocol !== 'file:') throw new Error('expected a plugin package');
      return new PluginModule(url, this.requireManifest(findPackageJSON(specifier, parent)));
    } catch (error) {
      // 只在顶层解析时判定“未找到”。import 中缺少依赖属于该插件加载失败。
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'MODULE_NOT_FOUND' || code === 'ERR_MODULE_NOT_FOUND') return;
      throw error;
    }
  }
}
