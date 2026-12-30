import { atom, onMount } from 'nanostores';

/**
 * ページがアクティブか。タブが表示されていて、かつウィンドウにフォーカスがある間だけ true。
 * ページ内の iframe（Turnstile など）にフォーカスがある場合も、hasFocus() は true を返す。
 * Whether the page is active: true only while the tab is visible and the window has focus.
 * hasFocus() also returns true while an iframe in the page (e.g. Turnstile) has the focus.
 */
export const $pageActive = atom(true);

onMount($pageActive, () => {
  const update = () => $pageActive.set(!document.hidden && document.hasFocus());
  const controller = new AbortController();
  const { signal } = controller;
  window.addEventListener('focus', update, { signal });
  window.addEventListener('blur', update, { signal });
  document.addEventListener('visibilitychange', update, { signal });
  update();
  return () => controller.abort();
});
