import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const git=(...args)=>execFileSync('git',args,{cwd:root});
const baseline=git('rev-parse','--verify','final^{commit}').toString().trim();
// Keeping the temporary baseline under the repository permits normal node_modules resolution.
const temporary=mkdtempSync(join(root,'.phase1-compat-'));
assert.equal(dirname(temporary),root);
const old=join(temporary,'baseline'), work=join(temporary,'work');
mkdirSync(old); mkdirSync(work);
try {
  const paths=git('ls-tree','-r','--name-only','final','src','package.json').toString().trim().split(/\r?\n/);
  assert.ok(paths.includes('src/main.ts'));
  for (const path of paths) {
    const target=resolve(old,path);
    const relative=path.replaceAll('\\','/');
    assert.ok(!relative.startsWith('/') && !relative.split('/').includes('..'));
    mkdirSync(dirname(target),{recursive:true});
    writeFileSync(target,git('show','final:'+path));
  }
  for (const name of ['cli-1','cli-1-flowchart','cli-1-errors']) {
    const input=readFileSync(join(root,'doc','transcript',name+'.txt'));
    const execute=entry=>{
      for (const output of ['result.svg','flowchart.svg']) rmSync(join(work,output),{force:true});
      writeFileSync(join(work,'other.svg'),readFileSync(join(root,'doc','transcript','other.svg')));
      const result=spawnSync(process.execPath,[entry],{cwd:work,input,encoding:null,timeout:30000});
      if (result.error) throw result.error;
      assert.equal(result.status,0,result.stderr.toString());
      assert.equal(result.stderr.length,0,result.stderr.toString());
      const artifact=name==='cli-1'?'result.svg':name==='cli-1-flowchart'?'flowchart.svg':undefined;
      return {stdout:result.stdout,svg:artifact?readFileSync(join(work,artifact)):undefined};
    };
    const before=execute(join(old,'src','main.ts'));
    const after=execute(join(root,'src','main.ts'));
    assert.deepEqual(after.stdout,before.stdout,name+': stdout differs from final');
    assert.deepEqual(after.svg,before.svg,name+': SVG differs from final');
    console.log('PASS '+name+': stdout'+(after.svg?' and SVG':'')+' byte-for-byte identical');
  }
  console.log('PASS Phase 1 compatibility against final '+baseline);
} finally {
  assert.equal(dirname(temporary),root);
  rmSync(temporary,{recursive:true,force:true});
}
