// 生成 dist/：版本清单和语言资源。它既是 Cloudflare Pages 的发布目录，也是扩展内置资源的来源。
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseManifest, sha256, type Manifest } from '../../extension/lib/format.ts';
import packageJson from '../package.json' with { type: 'json' };
import { PARTS, ROOT, readChinese, readSource } from './common.ts';

const dist = join(ROOT, 'dist');
const { totals } = readSource();

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'locales/zh-CN'), { recursive: true });

const resources = {} as Manifest['resources'];
for (const part of PARTS) {
  const texts = readChinese(part);
  const bytes = new TextEncoder().encode(JSON.stringify(texts));
  const file = `locales/zh-CN/${part}.json`;
  writeFileSync(join(dist, file), bytes);
  resources[part] = { file, sha256: await sha256(bytes), bytes: bytes.byteLength, count: Object.keys(texts).length, total: totals[part] };
}

const manifest = parseManifest({ schema: 1, version: packageJson.version, updatedAt: new Date().toISOString().slice(0, 10), resources });
writeFileSync(join(dist, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
writeFileSync(join(dist, '_headers'), '/*\n  Access-Control-Allow-Origin: *\n  X-Content-Type-Options: nosniff\n  Cache-Control: no-cache\n');
console.log(`dist/ 已生成，版本 ${manifest.version}`);
