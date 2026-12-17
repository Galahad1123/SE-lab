import { writeFileSync } from 'node:fs';
import { GitSnapshot } from './GitSnapshot.ts';

try {
  const args = process.argv.slice(2);
  const action = args.at(-1);
  if (action === '--write' || action === '--check') args.pop();
  const target = args[0] ?? 'p2';
  if (args.length > 1 || !/^(?:p2-cli-core|p2|HEAD|[0-9a-f]{7,40})$/.test(target)) {
    throw new Error('用法：node docs/metrics/report.ts [p2-cli-core|HEAD|p2|提交哈希] [--write|--check]');
  }
  const snapshot = new GitSnapshot(target);
  const base = new GitSnapshot('final');
  if (action === '--write') {
    const tagged = target === 'p2-cli-core' || target === 'p2';
    const file = tagged ? target + '.md' : 'freeze.md';
    writeFileSync(new URL(file, import.meta.url), tagged ? snapshot.compare(base) : snapshot.freeze(base), 'utf8');
    console.log('已生成 docs/metrics/' + file);
  } else {
    if (action === '--check') {
      snapshot.check(base);
      console.log('PASS ' + target + ' 的运行源码、基线和度量表与冻结报告一致');
    }
    process.stdout.write(snapshot.compare(base));
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
