// 下载的语言资源，存在扩展的 IndexedDB 里。一次更新在一个事务内写完，不会留下一半。

import { PARTS, type Manifest, type Part } from './format.ts';

const STORE = 'resources';

const result = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

async function open(): Promise<IDBDatabase> {
  const request = indexedDB.open('ayanami-zh', 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE);
  return result(request);
}

async function change(work: (store: IDBObjectStore) => void): Promise<void> {
  const database = await open();
  try {
    const transaction = database.transaction(STORE, 'readwrite');
    const done = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
    work(transaction.objectStore(STORE));
    await done;
  } finally {
    database.close();
  }
}

async function get(key: string): Promise<unknown> {
  const database = await open();
  try {
    return await result(database.transaction(STORE).objectStore(STORE).get(key));
  } finally {
    database.close();
  }
}

export const readManifest = () => get('manifest');
export const readBytes = (part: Part) => get(part) as Promise<Uint8Array<ArrayBuffer> | undefined>;

export const save = (manifest: Manifest, files: Record<Part, Uint8Array<ArrayBuffer>>) => change((store) => {
  for (const part of PARTS) store.put(files[part], part);
  store.put(manifest, 'manifest');
});

export const clear = () => change((store) => store.clear());
