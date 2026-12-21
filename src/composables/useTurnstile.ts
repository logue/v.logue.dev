import { onUnmounted, readonly, shallowRef, type ShallowRef } from 'vue';

/** Turnstile のサイトキー（公開してよい値） / Turnstile site key (safe to expose) */
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;

interface Turnstile {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let scriptPromise: Promise<Turnstile> | undefined;

/** スクリプトは必要になったときに初めて読む。使わない人の通信は増やさない。 / Load the script only when needed; no extra traffic for those who never use it. */
const loadTurnstile = () =>
  (scriptPromise ??= new Promise<Turnstile>((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    const fail = () => {
      // 次に開いたときに読み直せるようにする。 / Let the next open try again.
      scriptPromise = undefined;
      script.remove();
      reject(new Error('turnstile'));
    };
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : fail());
    script.onerror = fail;
    document.head.append(script);
  }));

/**
 * Turnstile のウィジェットを container に置き、トークンを管理する。
 * Places a Turnstile widget in the container and keeps track of its token.
 */
export function useTurnstile(container: Readonly<ShallowRef<HTMLElement | null>>, action: string) {
  const token = shallowRef('');
  let widgetId: string | undefined;
  let widgetLanguage = '';

  const remove = () => {
    token.value = '';
    if (widgetId) window.turnstile?.remove(widgetId);
    widgetId = undefined;
  };

  /** ウィジェットを置く。言語が変わっていたら作り直す。 / Place the widget; rebuild it if the language changed. */
  const mount = async (language: string) => {
    const turnstile = await loadTurnstile();
    if (!container.value || (widgetId && widgetLanguage === language)) return;
    remove();
    widgetLanguage = language;
    widgetId = turnstile.render(container.value, {
      sitekey: SITE_KEY,
      action,
      language,
      theme: 'dark',
      callback: (value: string) => (token.value = value),
      'expired-callback': () => (token.value = ''),
      'error-callback': () => (token.value = '')
    });
  };

  /** トークンは一度しか使えないので、送ったら取り直す。 / A token is single-use, so get a new one after sending. */
  const reset = () => {
    token.value = '';
    if (widgetId) window.turnstile?.reset(widgetId);
  };

  onUnmounted(remove);

  return { token: readonly(token), mount, reset };
}
