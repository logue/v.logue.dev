import { createI18n, type Composer } from 'vue-i18n';

import en from './locales/en';
import ja from './locales/ja';
import zhHans from './locales/zh-Hans';

/** 対応言語。label はその言語自身の表記にする。 / Supported locales; each label is written in its own language. */
export const LOCALES = [
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'zh-Hans', label: '简体中文' }
] as const;

export type Locale = (typeof LOCALES)[number]['code'];

const STORAGE_KEY = 'locale';

/**
 * アイランドは別々の Vue アプリなので app.use() はせず、このインスタンスの global を直接使う。
 * ビルド時の HTML と食い違わないよう、最初は必ず英語。ブラウザの言語は restoreLocale() で反映する。
 * Islands are separate Vue apps, so skip app.use() and use this instance's global composer directly.
 * It always starts in English to match the prerendered HTML; restoreLocale() applies the visitor's language.
 */
const i18n = createI18n({
  legacy: false,
  locale: 'en' as Locale,
  fallbackLocale: 'en',
  messages: { en, ja, 'zh-Hans': zhHans }
});

export const { t, locale } = i18n.global;

/** app.use() をしていないので、<I18nT> にはこれを i18n として渡す。型は <I18nT> が求める緩いものに合わせる。 / Without app.use(), <I18nT> needs this passed as its i18n prop; widened to the type it expects. */
export const composer = i18n.global as unknown as Composer;

/** 言語タグを対応言語に読み替える。zh-CN も zh-TW も簡体字にする。 / Map a language tag to a supported locale; every zh-* becomes Simplified Chinese. */
const matchLocale = (tag: string | null): Locale | undefined => {
  const language = tag?.toLowerCase().split('-')[0];
  return LOCALES.find(({ code }) => code.split('-')[0] === language)?.code;
};

const readStored = (): string | null => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    // 保存領域が使えない環境では、覚えていないものとして扱う。 / Without storage, act as if nothing was saved.
    return null;
  }
};

/** 前回選んだ言語、なければブラウザの言語にする。マウント後に呼ぶ。 / Use the saved choice, else the browser's language. Call after mount. */
export const restoreLocale = () => {
  locale.value =
    [readStored(), ...navigator.languages].map(matchLocale).find(code => code !== undefined) ??
    'en';
};

/** 言語を切り替えて、次回のために覚えておく。 / Switch the language and remember it for next time. */
export const selectLocale = (code: string) => {
  const next = matchLocale(code);
  if (!next) return;
  locale.value = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // 覚えられなくても、切り替え自体はできている。 / The switch still works even if it can't be remembered.
  }
};
