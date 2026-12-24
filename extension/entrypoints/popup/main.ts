import { PARTS, type Part } from '../../lib/format.ts';
import type { Fallback, PopupRequest, Status } from '../../lib/messages.ts';

const NAMES: Record<Part, string> = { ui: '界面', story: '剧情', ds: 'DS 版台词', quiz: '问答' };
const REPOSITORY = import.meta.env.WXT_REPOSITORY_URL;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const enabled = $<HTMLInputElement>('enabled');
const autoUpdate = $<HTMLInputElement>('autoUpdate');
const fallback = $<HTMLSelectElement>('fallback');
const updateButton = $<HTMLButtonElement>('update');
const clearButton = $<HTMLButtonElement>('clear');

// 向下取整，没翻完就不显示 100%
const percent = (count: number, total: number) => `${(total ? Math.floor((count / total) * 1000) / 10 : 0).toFixed(1)}%`;

function noteFor({ online, lastError, lastCheck }: Status) {
  if (!online) return '此版本只使用内置译文，未配置在线更新。';
  if (lastError) return `上次检查更新失败：${lastError}`;
  return lastCheck ? `上次检查：${new Date(lastCheck).toLocaleString('zh-CN')}` : '尚未检查更新。';
}

function show(status: Status, note = noteFor(status)) {
  const { manifest: { version, updatedAt, resources }, origin, online } = status;
  enabled.checked = status.enabled;
  autoUpdate.checked = status.autoUpdate && online;
  autoUpdate.disabled = !online;
  fallback.value = status.fallback;
  $('version').textContent = `v${version}（${updatedAt}）`;
  const all = PARTS.map((part) => resources[part]);
  const sum = (key: 'count' | 'total') => all.reduce((total, resource) => total + resource[key], 0);
  $('total').textContent = percent(sum('count'), sum('total'));
  $('parts').replaceChildren(...PARTS.map((part) => {
    const { count, total } = resources[part];
    const item = document.createElement('li');
    const name = Object.assign(document.createElement('span'), { textContent: NAMES[part] });
    const bar = Object.assign(document.createElement('progress'), { max: total, value: count, ariaLabel: NAMES[part] });
    const value = Object.assign(document.createElement('span'), { textContent: percent(count, total) });
    item.append(name, bar, value);
    return item;
  }));
  $('note').textContent = note;
  updateButton.disabled = !online;
  clearButton.disabled = origin === 'seed';
}

async function send(request: PopupRequest): Promise<Status> {
  const { value, error } = await browser.runtime.sendMessage(request) as { value?: Status; error?: string };
  if (!value) throw new Error(error);
  return value;
}

async function run(request: PopupRequest, note?: (status: Status) => string | undefined) {
  try {
    const status = await send(request);
    show(status, note?.(status));
  } catch (error) {
    console.error(error);
    $('note').textContent = '操作失败，请重新打开此面板。';
  }
}

const reload = () => '刷新游戏页面后生效。';
enabled.addEventListener('change', () => run({ type: 'set', settings: { enabled: enabled.checked } }, reload));
autoUpdate.addEventListener('change', () => run({ type: 'set', settings: { autoUpdate: autoUpdate.checked } }));
fallback.addEventListener('change', () => run({ type: 'set', settings: { fallback: fallback.value as Fallback } }, reload));
clearButton.addEventListener('click', () => run({ type: 'clear' }, () => '缓存已清除，改用内置译文。'));
updateButton.addEventListener('click', async () => {
  const before = $('version').textContent;
  updateButton.disabled = true;
  $('note').textContent = '正在检查…';
  await run({ type: 'update' }, ({ lastError, manifest: { version, updatedAt } }) => (
    lastError ? undefined : before === `v${version}（${updatedAt}）` ? '已是最新版本。' : '已更新，刷新游戏页面后生效。'));
});

if (REPOSITORY) {
  for (const [id, path] of [['repository', ''], ['issues', '/issues']] as const) {
    const link = $<HTMLAnchorElement>(id);
    link.href = REPOSITORY + path;
    link.hidden = false;
  }
}

run({ type: 'status' });
