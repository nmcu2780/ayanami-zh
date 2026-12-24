// 列出未翻译的条目，按场景分批，每行一条 JSON：{ id, ja, en }。
//   npm run -s todo -- story            各场景剩余条数
//   npm run -s todo -- story scr_ea003  该场景的待译条目
import { PARTS, readChinese, readOriginal, type Part } from './common.ts';

const [part, scene] = process.argv.slice(2) as [Part, string?];
if (!PARTS.includes(part)) throw new Error(`用法：todo <${PARTS.join('|')}> [场景]`);

const sceneOf = (id: string) => id.split(part === 'quiz' ? '.' : ':')[0]!;
const japanese = readOriginal('ja', part);
const english = readOriginal('en', part);
const chinese = readChinese(part);
const missing = Object.keys(japanese).filter((id) => japanese[id] && !(id in chinese));

if (scene) {
  for (const id of missing.filter((id) => sceneOf(id) === scene)) console.log(JSON.stringify({ id, ja: japanese[id], en: english[id] }));
} else {
  const counts = new Map<string, number>();
  for (const id of missing) counts.set(sceneOf(id), (counts.get(sceneOf(id)) ?? 0) + 1);
  for (const [name, count] of counts) console.log(`${name}\t${count}`);
  console.log(`共 ${missing.length} 条`);
}
