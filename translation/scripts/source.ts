// 下载固定提交的日文、英文原文到 .source/（不入库）。
//   npm run source                 下载 source.json 里的提交
//   npm run source -- --update     换到上游最新提交，并列出日文有变动、需要复查的译文
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { PARTS, SUFFIX, joined, originalFile, readChinese, readOriginal, readSource, writeSource } from './common.ts';

async function get(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} (${response.status})`);
  return response;
}

async function download(repository: string, commit: string) {
  await Promise.all(PARTS.flatMap((part) => ['ja', 'en'].map(async (language) => {
    const file = originalFile(commit, language, part);
    if (existsSync(file)) return;
    const text = await (await get(`https://cdn.jsdelivr.net/gh/${repository}@${commit}/data/lang/${language}${SUFFIX[part]}.json`)).text();
    JSON.parse(text);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  })));
}

const source = readSource();
await download(source.repository, source.commit);

if (process.argv.includes('--update')) {
  const { sha } = await (await get(`https://api.github.com/repos/${source.repository}/commits/HEAD`)).json();
  await download(source.repository, sha);
  for (const part of PARTS) {
    const before = readOriginal('ja', part, source.commit);
    const after = readOriginal('ja', part, sha);
    const chinese = readChinese(part);
    source.totals[part] = Object.keys(after).length;
    for (const id of Object.keys(chinese)) {
      if (!(id in after)) console.log(`${part}: ${id} 已从游戏中移除`);
      else if (joined(before[id] ?? '') !== joined(after[id]!)) console.log(`${part}: ${id} 的日文有变动：${JSON.stringify(after[id])}`);
    }
  }
  source.commit = sha;
  writeSource(source);
}
console.log(`原文提交 ${source.commit}`);
