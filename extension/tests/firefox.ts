// 在 Firefox 里装上 .output/firefox-mv3，确认菜单和开场剧情是中文。先运行 npm run build。
// FIREFOX 指定程序路径。遵循 HTTPS_PROXY。
import assert from 'node:assert/strict';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const { FIREFOX, HTTPS_PROXY } = process.env;
if (!FIREFOX) throw new Error('请用环境变量 FIREFOX 指定 Firefox 的路径');
const proxy = HTTPS_PROXY ? new URL(HTTPS_PROXY) : null;

const browser = await puppeteer.launch({
  browser: 'firefox',
  executablePath: FIREFOX,
  headless: true,
  extraPrefsFirefox: {
    'intl.accept_languages': 'zh-CN',
    ...(proxy && { 'network.proxy.type': 1, 'network.proxy.ssl': proxy.hostname, 'network.proxy.ssl_port': Number(proxy.port) }),
  },
});
try {
  await browser.installExtension(join(import.meta.dirname, '../.output/firefox-mv3'));
  const page = await browser.newPage();
  await page.goto('https://rei.ayanami.date/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.lead')?.textContent);
  const found = await page.evaluate(async () => ({
    language: document.documentElement.lang,
    about: document.querySelector('.plates a')!.textContent,
    story: (await (await fetch('data/lang/zh-CN.json')).json())['scr_ea001:0'],
  }));
  assert.deepEqual(found, { language: 'zh-CN', about: '简介', story: '律子：请进。' });
  console.log(`✔ ${await browser.version()}：菜单和开场剧情为中文`);
} finally {
  await browser.close();
}
