import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
function files(directory: string): string[] {
  return readdirSync(directory,{withFileTypes:true}).flatMap(item=>item.isDirectory()?files(join(directory,item.name)):item.name.endsWith('.ts')?[join(directory,item.name)]:[]);
}
function imports(file: string): string[] {
  const source=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true);
  const result: string[]=[];
  for (const statement of source.statements) {
    if ((ts.isImportDeclaration(statement)||ts.isExportDeclaration(statement)) && statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)) result.push(statement.moduleSpecifier.text);
  }
  return result;
}
test('core does not import plugin implementations or host; plugins use only SDK and own modules',()=>{
  const sdk=join(root,'src','public.ts');
  for (const file of files(join(root,'src'))) {
    const name=relative(join(root,'src'),file).replaceAll('\\','/');
    if (name==='main.ts'||name.startsWith('host/')) continue;
    for (const specifier of imports(file)) {
      if (!specifier.startsWith('.')) continue;
      const target=resolve(dirname(file),specifier);
      const targetName=relative(join(root,'src'),target).replaceAll('\\','/');
      if (name.startsWith('plugins/')) {
        const plugin=name.split('/')[1];
        assert.ok(target===sdk||targetName.startsWith('plugins/'+plugin+'/'),name+' imports non-public dependency '+specifier);
      } else assert.ok(!targetName.startsWith('plugins/')&&!targetName.startsWith('host/'),name+' imports implementation '+specifier);
    }
  }
});

test('运行时每个类独占一个同名文件，包入口仅负责导出', () => {
  const src = join(root, 'src');
  const issues: string[] = [];
  for (const file of files(src)) {
    if (file.endsWith('.test.ts')) continue;
    const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest);
    const classes = ast.statements.filter(ts.isClassDeclaration);
    if (classes.length > 1 || classes.some(item => item.name?.text + '.ts' !== basename(file))) {
      issues.push(relative(src, file));
    }
  }
  assert.deepEqual(issues, []);
});
