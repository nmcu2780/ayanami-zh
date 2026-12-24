// 把翻译工程的产物放进扩展，作为离线可用的内置资源。
import { cpSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const seed = join(import.meta.dirname, '../public/seed');
const translation = join(import.meta.dirname, '../../translation/scripts/build.ts');
if (existsSync(translation)) {
  await import(translation);
  rmSync(seed, { recursive: true, force: true });
  cpSync(join(import.meta.dirname, '../../translation/dist'), seed, { recursive: true, filter: (file) => !file.endsWith('_headers') });
}
