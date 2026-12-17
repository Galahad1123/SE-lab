import { writeFileSync } from 'node:fs';
import { GitSnapshot } from './GitSnapshot.ts';

try {
  const args = process.argv.slice(2);
  const write = args.at(-1) === '--write';
  if (write) args.pop();
  const target = args[0] ?? 'p2';
  if (args.length > 1 || !/^(?:p2-cli-core|p2|HEAD|[0-9a-f]{7,40})$/.test(target)) {
    throw new Error('用法：node docs/metrics/report.ts [p2-cli-core|HEAD|p2|提交哈希] [--write]');
  }
  const result = new GitSnapshot(target).compare(new GitSnapshot('final'));
  if (write) {
    writeFileSync(new URL(target + '.md', import.meta.url), result, 'utf8');
    console.log('已生成 docs/metrics/' + target + '.md');
  } else {
    process.stdout.write(result);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
