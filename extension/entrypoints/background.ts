import * as cache from '../lib/cache.ts';
import { PARTS } from '../lib/format.ts';
import type { Offer, Request, Settings, Status } from '../lib/messages.ts';
import { active, texts, update } from '../lib/resources.ts';

const REMOTE = import.meta.env.WXT_LOCALE_URL?.replace(/\/$/, '') ?? '';
const CHECK_EVERY = 60 * 60 * 1000;
const DEFAULTS: Settings = { enabled: true, autoUpdate: true, fallback: 'ja' };

export default defineBackground(() => {
  const seed = browser.runtime.getURL('/seed' as '/');
  let updating: Promise<void> | null = null;

  const settings = () => browser.storage.local.get({ ...DEFAULTS }) as Promise<Settings>;

  function check(): Promise<void> {
    updating ??= (async () => {
      let lastError: string | null = null;
      try {
        await update(REMOTE, seed);
      } catch (error) {
        console.error(error);
        lastError = error instanceof Error ? error.message : String(error);
      }
      await browser.storage.local.set({ lastCheck: Date.now(), lastError });
    })().finally(() => { updating = null; });
    return updating;
  }

  async function checkIfDue() {
    const { autoUpdate, lastCheck } = await browser.storage.local.get({ autoUpdate: DEFAULTS.autoUpdate, lastCheck: 0 }) as { autoUpdate: boolean; lastCheck: number };
    if (REMOTE && autoUpdate && Date.now() - lastCheck > CHECK_EVERY) await check();
  }

  async function offer(): Promise<Offer> {
    const { enabled, fallback } = await settings();
    if (!enabled) return null;
    const { manifest } = await active(seed);
    return { parts: PARTS.filter((part) => manifest.resources[part].count > 0), fallback };
  }

  async function status(): Promise<Status> {
    const [current, now, log] = await Promise.all([active(seed), settings(), browser.storage.local.get({ lastCheck: null, lastError: null })]);
    return { ...now, ...current, online: Boolean(REMOTE), ...(log as Pick<Status, 'lastCheck' | 'lastError'>) };
  }

  async function answer(request: Request): Promise<Offer | string | Status> {
    switch (request.type) {
      case 'offer': {
        const found = await offer();
        if (found) checkIfDue().catch(console.error); // 不等它：这次用现有的，更新下次打开时生效
        return found;
      }
      case 'texts': return texts(request.part, seed);
      case 'update': if (REMOTE) await check(); break;
      case 'clear': await cache.clear(); break;
      case 'set': await browser.storage.local.set(request.settings); break;
    }
    return status();
  }

  browser.runtime.onMessage.addListener((request: Request, _sender, respond: (value: unknown) => void) => {
    answer(request).then((value) => respond({ value }), (error) => {
      console.error(error);
      respond({ error: String(error) });
    });
    return true;
  });
});
