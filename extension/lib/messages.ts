import type { Manifest, Part } from './format.ts';

export const GAME = 'https://rei.ayanami.date/*';

/** 译文没有的句子显示哪种语言。 */
export type Fallback = 'ja' | 'en';

export interface Settings {
  enabled: boolean;
  autoUpdate: boolean;
  fallback: Fallback;
}

/** 页面需要的语言列表信息；null 表示不介入。 */
export type Offer = { parts: Part[]; fallback: Fallback } | null;

export interface Status extends Settings {
  manifest: Manifest;
  origin: 'cache' | 'seed';
  online: boolean;
  lastCheck: number | null;
  lastError: string | null;
}

export type PageRequest = { type: 'offer' } | { type: 'texts'; part: Part };
export type PopupRequest = { type: 'status' } | { type: 'update' } | { type: 'clear' } | { type: 'set'; settings: Partial<Settings> };
export type Request = PageRequest | PopupRequest;

export const CHANNEL = 'ayanami-zh';
