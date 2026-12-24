// 按上游 i18n/README.md 的格式（"编号":["日文","译文"]）导出到 dist-upstream/zh-CN/，用于向原项目提交中文。
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PARTS, ROOT, SUFFIX, readChinese, readOriginal } from './common.ts';

const folder = join(ROOT, 'dist-upstream/zh-CN');
mkdirSync(folder, { recursive: true });
for (const part of PARTS) {
  const chinese = readChinese(part);
  const lines = Object.entries(readOriginal('ja', part)).map(([id, japanese]) => `${JSON.stringify(id)}:${JSON.stringify([japanese, chinese[id] ?? ''])}`);
  writeFileSync(join(folder, `zh-CN${SUFFIX[part]}.json`), `{\n${lines.join(',\n')}\n}\n`);
}
console.log(folder);
