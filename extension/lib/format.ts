// 语言资源的格式。翻译工程用它生成资源，扩展用它校验下载的内容。

export const PARTS = ['ui', 'story', 'ds', 'quiz'] as const;
export type Part = (typeof PARTS)[number];
export type Texts = Record<string, string | string[]>;

export interface Resource {
  file: string;
  sha256: string;
  bytes: number;
  count: number;
  total: number;
}

export interface Manifest {
  schema: 1;
  version: string;
  updatedAt: string;
  resources: Record<Part, Resource>;
}

const MOST_BYTES = 8 * 2 ** 20;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isWhole = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const matches = (value: unknown, pattern: RegExp): value is string => typeof value === 'string' && pattern.test(value);

export function parseManifest(value: unknown): Manifest {
  if (!isObject(value) || value.schema !== 1) throw new Error('版本清单的格式不受支持');
  if (!matches(value.version, /^\d{1,6}\.\d{1,6}\.\d{1,6}$/) || !matches(value.updatedAt, /^\d{4}-\d\d-\d\d$/)) throw new Error('版本清单的版本信息有误');
  const listed = value.resources;
  if (!isObject(listed)) throw new Error('版本清单没有资源');
  const resources = {} as Record<Part, Resource>;
  for (const part of PARTS) {
    const entry = listed[part];
    if (!isObject(entry) || entry.file !== `locales/zh-CN/${part}.json` || !matches(entry.sha256, /^[0-9a-f]{64}$/)
      || !isWhole(entry.bytes) || entry.bytes > MOST_BYTES || !isWhole(entry.count) || !isWhole(entry.total)) throw new Error(`版本清单中的 ${part} 有误`);
    resources[part] = { file: entry.file, sha256: entry.sha256, bytes: entry.bytes, count: entry.count, total: entry.total };
  }
  return { schema: 1, version: value.version, updatedAt: value.updatedAt, resources };
}

export function parseTexts(json: string): Texts {
  const value: unknown = JSON.parse(json);
  if (!isObject(value)) throw new Error('语言资源不是对象');
  for (const [id, text] of Object.entries(value)) {
    if (typeof text !== 'string' && !(Array.isArray(text) && text.length && text.every((page) => typeof page === 'string'))) throw new Error(`语言资源中的 ${id} 不是文本`);
  }
  return value as Texts;
}

export async function sha256(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function compareVersions(a: string, b: string): number {
  const [left, right] = [a, b].map((version) => version.split('.').map(Number)) as [number[], number[]];
  const at = left.findIndex((part, i) => part !== right[i]);
  return at < 0 ? 0 : left[at]! - right[at]!;
}

export const sameResources = (a: Manifest, b: Manifest) => PARTS.every((part) => a.resources[part].sha256 === b.resources[part].sha256);
