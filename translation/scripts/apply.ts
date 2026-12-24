// 从标准输入导入译文，每行：编号<Tab>译文。换行写作 ⏎，分页写作 ⏎⏎。日文相同而尚无译文的剧情台词一并填上。
//   npm run -s apply -- story < 译文.tsv
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PARTS, ROOT, joined, readChinese, readOriginal, type Part, type Texts } from './common.ts';

const part = process.argv[2] as Part;
if (!PARTS.includes(part)) throw new Error(`用法：apply <${PARTS.join('|')}>`);

const japanese = readOriginal('ja', part);
const chinese = readChinese(part);
const isLine = (id: string) => /^[^.]+:\d+$/.test(id) && !/^(stat|word):/.test(id);
const added = new Map<string, string | string[]>();

for (const line of readFileSync(0, 'utf8').split('\n').filter(Boolean)) {
  const [id, text, ...rest] = line.split('\t');
  if (!id || !text || rest.length || !Object.hasOwn(japanese, id)) throw new Error(`这一行有误：${line}`);
  const pages = text.split('⏎⏎').map((page) => page.replaceAll('⏎', '\n'));
  chinese[id] = pages.length > 1 ? pages : pages[0]!;
  if (isLine(id)) added.set(joined(japanese[id]!), chinese[id]!);
}

let filled = 0;
const sorted: Texts = {};
for (const id of Object.keys(japanese)) {
  const same = isLine(id) ? added.get(joined(japanese[id]!)) : undefined;
  if (!(id in chinese) && same) {
    chinese[id] = same;
    filled += 1;
  }
  if (id in chinese) sorted[id] = chinese[id]!;
}
writeFileSync(join(ROOT, 'zh-CN', `${part}.json`), `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`${part}: ${Object.keys(sorted).length} 条，其中自动填充 ${filled} 条`);
