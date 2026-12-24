// 选用哪一份译文，以及在线更新。

import * as cache from './cache.ts';
import { PARTS, compareVersions, parseManifest, parseTexts, sameResources, sha256, type Manifest, type Part } from './format.ts';

type Bytes = Uint8Array<ArrayBuffer>;
export interface Active {
  manifest: Manifest;
  origin: 'cache' | 'seed';
}

const decode = (bytes: Bytes) => new TextDecoder('utf-8', { fatal: true }).decode(bytes);

async function get(url: string, options?: RequestInit): Promise<Response> {
  const response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(60_000), ...options });
  if (!response.ok) throw new Error(`下载失败（${response.status}）`);
  return response;
}

/** 内置资源与缓存中较新的一份。 */
export async function active(seed: string): Promise<Active> {
  const built = parseManifest(await (await get(`${seed}/manifest.json`)).json());
  try {
    const stored = await cache.readManifest();
    if (stored) {
      const manifest = parseManifest(stored);
      if (compareVersions(manifest.version, built.version) >= 0) return { manifest, origin: 'cache' };
    }
  } catch (error) {
    console.error('汉化缓存无法读取，改用内置资源', error);
  }
  return { manifest: built, origin: 'seed' };
}

async function verified(bytes: Bytes, expected: string): Promise<Bytes> {
  if (await sha256(bytes) !== expected) throw new Error('资源校验不符');
  return bytes;
}

async function read({ manifest, origin }: Active, part: Part, seed: string): Promise<Bytes> {
  const { file, sha256: expected } = manifest.resources[part];
  const bytes = origin === 'cache' ? await cache.readBytes(part) : await (await get(`${seed}/${file}`)).bytes();
  if (!bytes) throw new Error(`缓存中没有 ${part}`);
  return verified(bytes, expected);
}

/** 一部分译文的 JSON。缓存损坏时清掉它，改用内置资源。 */
export async function texts(part: Part, seed: string): Promise<string> {
  const current = await active(seed);
  try {
    return decode(await read(current, part, seed));
  } catch (error) {
    if (current.origin === 'seed') throw error;
    console.error('汉化缓存已损坏，改用内置资源', error);
    await cache.clear().catch(console.error);
    return decode(await read(await active(seed), part, seed));
  }
}

/** 与线上版本比较，只下载有变动的文件，全部通过校验后才替换缓存。返回是否有更新。 */
export async function update(remote: string, seed: string): Promise<boolean> {
  const next = parseManifest(await (await get(`${remote}/manifest.json`, { cache: 'no-cache' })).json());
  const current = await active(seed);
  if (current.origin === 'seed' && compareVersions(next.version, current.manifest.version) < 0) return false; // 内置的更新
  if (next.version === current.manifest.version && sameResources(next, current.manifest)) return false;

  const files = Object.fromEntries(await Promise.all(PARTS.map(async (part): Promise<[Part, Bytes]> => {
    const { file, sha256: expected } = next.resources[part];
    if (current.manifest.resources[part].sha256 === expected) {
      const kept = await read(current, part, seed).catch(() => null);
      if (kept) return [part, kept];
    }
    const bytes = await verified(await (await get(`${remote}/${file}`, { cache: 'no-cache' })).bytes(), expected);
    parseTexts(decode(bytes));
    return [part, bytes];
  }))) as Record<Part, Bytes>;
  await cache.save(next, files);
  return true;
}
