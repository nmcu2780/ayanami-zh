import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PARTS, parseTexts, type Part, type Texts } from '../../extension/lib/format.ts';

export { PARTS, type Part, type Texts };

export const ROOT = join(import.meta.dirname, '..');
export const SUFFIX: Record<Part, string> = { ui: '-ui', story: '', ds: '-ds', quiz: '-quiz' };

export interface Source {
  repository: string;
  commit: string;
  totals: Record<Part, number>;
}

const SOURCE_FILE = join(ROOT, 'source.json');

export const readSource = (): Source => JSON.parse(readFileSync(SOURCE_FILE, 'utf8'));
export const writeSource = (source: Source) => writeFileSync(SOURCE_FILE, `${JSON.stringify(source, null, 2)}\n`);

export const readChinese = (part: Part): Texts => parseTexts(readFileSync(join(ROOT, 'zh-CN', `${part}.json`), 'utf8'));

export const originalFile = (commit: string, language: string, part: Part) => join(ROOT, '.source', commit, `${language}${SUFFIX[part]}.json`);

export function readOriginal(language: 'ja' | 'en', part: Part, commit = readSource().commit): Texts {
  const file = originalFile(commit, language, part);
  if (!existsSync(file)) throw new Error('缺少原文，请先运行 npm run source');
  return JSON.parse(readFileSync(file, 'utf8'));
}

export const joined = (text: string | string[]) => [text].flat().join('\n');
