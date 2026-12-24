// 游戏的语言列表（data/lang/index.json）和语言文件。

import type { Part } from './format.ts';
import type { Offer } from './messages.ts';

export const ID = 'zh-CN';
const FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC", "Source Han Sans SC"';
const FILES: Record<string, Part> = { '-ui': 'ui', '': 'story', '-ds': 'ds', '-quiz': 'quiz' };

export type Target = 'index' | Part;

/** 这个请求是语言列表或中文文件吗？其他请求一律不管。 */
export function targetOf(url: URL, origin: string): Target | null {
  if (url.origin !== origin) return null;
  if (url.pathname === '/data/lang/index.json') return 'index';
  const file = /^\/data\/lang\/zh-CN(|-ui|-ds|-quiz)\.json$/.exec(url.pathname);
  return file ? FILES[file[1]!]! : null;
}

interface Language {
  id: string;
  fallback?: boolean;
}

/** 在语言列表里加上简体中文。返回 null 表示保持原样：格式变了，或游戏自己有了中文。 */
export function addChinese(index: unknown, offer: NonNullable<Offer>, preferred: string | undefined): object | null {
  const languages = (index as { languages?: Language[] } | null)?.languages;
  if (!Array.isArray(languages) || !languages.length || languages.some(({ id }) => typeof id !== 'string' || id === ID)) return null;
  const chinese = {
    id: ID,
    label: '简体中文',
    parts: offer.parts,
    font: FONT,
    // 不写 rest 时，游戏用列表中的第一种语言（日语）补足
    ...(offer.fallback === 'en' && languages.some(({ id }) => id === 'en') && { rest: 'en' }),
  };
  // 游戏只认得 zh-CN。对 zh、zh-TW 等浏览器，让中文代替英文作首选。
  const isDefault = /^zh\b/i.test(preferred ?? '');
  const others = isDefault ? languages.map(({ fallback, ...language }) => language) : languages;
  return { ...(index as object), languages: [...others, isDefault ? { ...chinese, fallback: true } : chinese] };
}
