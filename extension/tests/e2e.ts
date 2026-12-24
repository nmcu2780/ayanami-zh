// 在 Chromium 里装上扩展，打开真实的游戏网站，并用本机服务器模拟在线更新。
// 需要网络和 Chromium：CHROMIUM 指定程序路径，否则用 Playwright 下载的那个。遵循 HTTPS_PROXY。
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright-core';
import { PARTS, sha256, type Manifest, type Part } from '../lib/format.ts';

const GAME = 'https://rei.ayanami.date/';
const PORT = 18460;
const root = join(import.meta.dirname, '..');
const work = mkdtempSync(join(tmpdir(), 'ayanami-zh-'));

const remote = { up: false, files: new Map<string, Uint8Array<ArrayBuffer>>(), asked: [] as string[] };
const server = createServer(({ url }, response) => {
  remote.asked.push(url!);
  const body = remote.up ? remote.files.get(url!) : undefined;
  response.writeHead(body ? 200 : 503, { 'access-control-allow-origin': '*' }).end(body);
}).listen(PORT, '127.0.0.1');

const seed = (file: string) => readFileSync(join(root, 'public/seed', file), 'utf8');

async function publish(version: string, lead: string, spoil = false) {
  const manifest: Manifest = JSON.parse(seed('manifest.json'));
  manifest.version = version;
  remote.files.clear();
  for (const part of PARTS) {
    const { file } = manifest.resources[part];
    const texts = JSON.parse(seed(file));
    if (part === 'ui') texts['ui:front.lead'] = lead;
    const bytes = new TextEncoder().encode(JSON.stringify(texts));
    manifest.resources[part].sha256 = await sha256(bytes);
    manifest.resources[part].bytes = bytes.byteLength;
    remote.files.set(`/${file}`, spoil && part === 'ui' ? new TextEncoder().encode('{"ui:front.lead":"篡改"}') : bytes);
  }
  remote.files.set('/manifest.json', new TextEncoder().encode(JSON.stringify(manifest)));
  remote.up = true;
  remote.asked.length = 0;
}

async function openGame(page: Page) {
  await page.goto(GAME);
  await page.waitForFunction(() => document.querySelector('.lead')?.textContent);
  return page.evaluate(() => ({
    language: document.documentElement.lang,
    lead: document.querySelector('.lead')!.textContent,
    languages: [...document.querySelectorAll<HTMLOptionElement>('#language option')].map(({ value }) => value),
  }));
}

const send = (popup: Page, request: object) => popup.evaluate(async (message) => (
  (await (globalThis as any).chrome.runtime.sendMessage(message)).value), request);

const steps: [string, (page: Page, popup: Page, context: BrowserContext) => Promise<void>][] = [
  ['服务器不可用时使用内置译文', async (page, popup) => {
    const { language, lead, languages } = await openGame(page);
    assert.equal(language, 'zh-CN');
    assert.equal(lead, JSON.parse(seed('locales/zh-CN/ui.json'))['ui:front.lead']);
    assert.deepEqual(languages.filter((id) => id === 'zh-CN'), ['zh-CN']);
    const status = await send(popup, { type: 'update' });
    assert.equal(status.origin, 'seed');
    assert.match(status.lastError, /503/);
  }],
  ['剧情来自扩展，其他语言来自网站', async (page) => {
    const [chinese, english] = await page.evaluate(() => Promise.all(['zh-CN', 'en'].map(async (id) => (await (await fetch(`data/lang/${id}.json`)).json())['scr_ea001:0'])));
    assert.equal(chinese, '律子：请进。');
    assert.equal(english, 'Ritsuko: Come in.');
  }],
  ['在线更新只下载有变动的文件', async (page, popup) => {
    await publish('99.0.0', '第一次更新');
    const status = await send(popup, { type: 'update' });
    assert.equal(status.lastError, null);
    assert.equal(status.origin, 'cache');
    assert.deepEqual(remote.asked, ['/manifest.json', '/locales/zh-CN/ui.json']);
    assert.equal((await openGame(page)).lead, '第一次更新');
  }],
  ['校验不符的更新被拒绝', async (page, popup) => {
    await publish('99.1.0', '第二次更新', true);
    const status = await send(popup, { type: 'update' });
    assert.match(status.lastError, /校验/);
    assert.equal(status.manifest.version, '99.0.0');
    assert.equal((await openGame(page)).lead, '第一次更新');
  }],
  ['缓存损坏时恢复到内置译文', async (page, popup) => {
    await popup.evaluate(() => new Promise<void>((resolve) => {
      const request = indexedDB.open('ayanami-zh');
      request.onsuccess = () => {
        const change = request.result.transaction('resources', 'readwrite');
        change.objectStore('resources').put(new Uint8Array([1, 2, 3]), 'ui');
        change.oncomplete = () => { request.result.close(); resolve(); };
      };
    }));
    assert.equal((await openGame(page)).lead, JSON.parse(seed('locales/zh-CN/ui.json'))['ui:front.lead']);
    assert.equal((await send(popup, { type: 'status' })).origin, 'seed');
  }],
  ['停用后网站保持原样', async (page, popup) => {
    await send(popup, { type: 'set', settings: { enabled: false } });
    const { language, languages } = await openGame(page);
    assert.equal(language, 'en');
    assert.ok(!languages.includes('zh-CN'));
    await send(popup, { type: 'set', settings: { enabled: true } });
  }],
  ['扩展没有响应时游戏以英语启动', async (_page, _popup, context) => {
    const page = await context.newPage();
    await page.addInitScript(() => { window.postMessage = () => {}; });
    assert.equal((await openGame(page)).language, 'en');
    await page.close();
  }],
];

try {
  execFileSync('npm', ['run', '-s', 'seed'], { cwd: root });
  execFileSync('npx', ['wxt', 'build'], { cwd: root, env: { ...process.env, WXT_LOCALE_URL: `http://127.0.0.1:${PORT}`, WXT_OUT_DIR: join(work, 'build') } });
  const extension = join(work, 'build/chrome-mv3');
  const context = await chromium.launchPersistentContext(join(work, 'profile'), {
    ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: 'chromium' }),
    locale: 'zh-CN',
    ...(process.env.HTTPS_PROXY && { proxy: { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1' } }),
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const popup = await context.newPage();
    await popup.goto(new URL('/popup.html', worker.url()).href);
    const page = await context.newPage();
    for (const [name, run] of steps) {
      await run(page, popup, context);
      console.log(`✔ ${name}`);
    }
    if (process.env.SHOT) {
      await popup.setViewportSize({ width: 300, height: 420 });
      await popup.reload();
      await popup.waitForSelector('#parts li');
      await popup.screenshot({ path: process.env.SHOT });
    }
  } finally {
    await context.close();
  }
} finally {
  server.close();
  rmSync(work, { recursive: true, force: true });
}
