// 在页面自己的环境里接管语言文件的请求。游戏脚本是 module，在 document_start 之后才运行。

import type { Part } from '../lib/format.ts';
import { addChinese, targetOf } from '../lib/language.ts';
import { CHANNEL, GAME, type Offer, type PageRequest } from '../lib/messages.ts';

export default defineContentScript({
  matches: [GAME],
  runAt: 'document_start',
  world: 'MAIN',
  main() {
    const original = window.fetch;
    const waiting = new Map<number, (value: unknown) => void>();
    let last = 0;

    window.addEventListener('message', ({ source, data }) => {
      if (source !== window || data?.channel !== CHANNEL || !data.answer) return;
      waiting.get(data.id)?.(data.value);
    });

    /** 向扩展要数据。超时或出错时得到 null，游戏照常继续。 */
    function ask<T>(request: PageRequest, patience: number): Promise<T | null> {
      const id = ++last;
      return new Promise<T | null>((resolve) => {
        const timer = setTimeout(() => resolve(null), patience);
        waiting.set(id, (value) => {
          clearTimeout(timer);
          resolve(value as T | null);
        });
        window.postMessage({ channel: CHANNEL, id, ...request }, location.origin);
      }).finally(() => waiting.delete(id));
    }

    const json = (body: string) => new Response(body, { headers: { 'content-type': 'application/json' } });

    async function index(response: Promise<Response>): Promise<Response> {
      const [answer, offer] = await Promise.all([response, ask<Offer>({ type: 'offer' }, 3000)]);
      if (!answer.ok || !offer) return answer;
      const list = await answer.clone().json().catch(() => null);
      const changed = addChinese(list, offer, navigator.languages[0]);
      native = !changed;
      return changed ? json(JSON.stringify(changed)) : answer;
    }

    // 没拿到的部分给空文件，游戏会用后备语言补上
    const texts = async (part: Part) => json(await ask<string>({ type: 'texts', part }, 15_000) ?? '{}');

    let native = false; // 游戏自带中文，不再介入

    window.fetch = function fetch(this: unknown, input: RequestInfo | URL, init?: RequestInit) {
      const pass = () => original.call(window, input, init);
      let target = null;
      try {
        target = targetOf(new URL(input instanceof Request ? input.url : input, document.baseURI), location.origin);
      } catch { /* 无效地址，交给浏览器报错 */ }
      if (!target || native) return pass();
      return target === 'index' ? index(pass()) : texts(target);
    };
  },
});
