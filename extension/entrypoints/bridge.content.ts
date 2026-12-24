// 页面脚本与扩展后台之间的通道。只转发两种只读请求。

import { PARTS, type Part } from '../lib/format.ts';
import { CHANNEL, GAME, type PageRequest } from '../lib/messages.ts';

function requestOf(data: { type?: unknown; part?: unknown }): PageRequest | null {
  if (data.type === 'offer') return { type: 'offer' };
  if (data.type === 'texts' && PARTS.includes(data.part as Part)) return { type: 'texts', part: data.part as Part };
  return null;
}

export default defineContentScript({
  matches: [GAME],
  runAt: 'document_start',
  main() {
    window.addEventListener('message', async ({ source, origin, data }) => {
      if (source !== window || origin !== location.origin || data?.channel !== CHANNEL || data.answer) return;
      const request = requestOf(data);
      if (!request) return;
      const answer = await browser.runtime.sendMessage(request).catch((error: unknown) => ({ error: String(error) }));
      window.postMessage({ channel: CHANNEL, answer: true, id: data.id, value: answer?.value ?? null }, location.origin);
    });
  },
});
