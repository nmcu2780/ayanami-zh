// 对照日文检查译文。规则与上游 tools/validate_i18n.py 一致，另加中文特有的检查。
import { PARTS, joined, readChinese, readOriginal, readSource } from './common.ts';

const PLACE = /\{[^{}]*\}/g;
const ALWAYS = ['{surname}', '{firstname}']; // 玩家姓名在任何句子里都可用
const KANA = /[\u3041-\u3096\u30a1-\u30fa\uff66-\uff9d]/;
// 对话框：每行 22.5 个全角字，共 4 行；放不下时字号最小缩到 60%。
const ROW = 22.5;
const ROWS = 4;
const SMALLEST = 0.6;

const width = (text: string) => [...text].reduce((sum, letter) => sum + (letter.codePointAt(0)! >= 0x2000 ? 1 : /[ .,:;!'"il]/.test(letter) ? 0.3 : /[A-Z]/.test(letter) ? 0.7 : 0.54), 0);
const rows = (page: string) => page.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil((width(line) * SMALLEST) / ROW)), 0);
const sameWord = (word: string) => word.normalize('NFKC').toLowerCase().replace(/[\s\-ー－‐]/g, '');

const problems: string[] = [];
const { totals } = readSource();

for (const part of PARTS) {
  const japanese = readOriginal('ja', part);
  const chinese = readChinese(part);
  const words = new Map<string, string>();
  if (Object.keys(japanese).length !== totals[part]) problems.push(`source.json: ${part} 的总数应为 ${Object.keys(japanese).length}`);

  for (const [id, value] of Object.entries(chinese)) {
    const report = (what: string) => problems.push(`${part}: ${id}: ${what}: ${JSON.stringify(value)}`);
    if (!Object.hasOwn(japanese, id)) {
      report('游戏里没有这个编号');
      continue;
    }
    const isLine = /^[^.]+:\d+$/.test(id) && !/^(stat|word):/.test(id);
    if (Array.isArray(value) && (!isLine || !value.length || value.some((page) => !page))) report('只有剧情台词能分页，且每页不能为空');
    const text = joined(value);
    const original = joined(japanese[id]!);
    if (!text && original) report('译文为空，未翻译的条目应当删除');
    const places = new Set(text.match(PLACE));
    const known = new Set(original.match(PLACE));
    for (const place of places) if (!known.has(place) && !ALWAYS.includes(place)) report(`多出占位符 ${place}`);
    for (const place of known) if (!places.has(place)) report(`缺少占位符 ${place}`);
    if (/[{}]/.test(text.replace(PLACE, ''))) report('括号不成对');
    if (/[\\\x00-\x09\x0b-\x1f]|@[a-z]/.test(text)) report('含控制字符');
    if (text !== text.trim()) report('首尾有空白');
    if (KANA.test(text)) report('残留日文假名');
    if (isLine) for (const page of [value].flat()) if (rows(page) * SMALLEST > ROWS) report('超出对话框，请分成两页');
    if (id.startsWith('word:')) {
      for (const spelling of text.split('\n')) {
        const other = words.get(sameWord(spelling));
        if (other && other !== id) report(`写法“${spelling}”与 ${other} 重复`);
        words.set(sameWord(spelling), id);
      }
    }
  }
  const count = Object.keys(chinese).length;
  console.log(`${part.padEnd(5)} ${count} / ${totals[part]} (${((count / totals[part]) * 100).toFixed(1)}%)`);
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`${problems.length} 个问题`);
  process.exit(1);
}
console.log('没有问题');
