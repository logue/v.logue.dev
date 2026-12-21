import { CONTACT_OPTIONS, type ContactValues } from '@/services/contact';

/**
 * 書きかけのお問い合わせ。このブラウザーの localStorage にだけ置き、送信できたら消す。
 * フォームにもそう書いてある（contact.draftNotice）ので、扱いを変えるときは文言も直すこと。
 * An unsent contact draft. It lives only in this browser's localStorage and is removed once sent.
 * The form says so too (contact.draftNotice); if this changes, update the wording.
 */
const STORAGE_KEY = 'contact-draft';

/** website は機械よけの欄なので、保存しない。 / website is the bot trap, so it is never saved. */
export type ContactDraft = Omit<ContactValues, 'website'>;

export const saveDraft = ({ website: _website, ...draft }: ContactValues) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // 保存できなくても、入力と送信はそのまま続けられる。 / Typing and sending still work without storage.
  }
};

/** 保存した内容を読む。形が崩れている項目は空にする。 / Read the draft; malformed fields come back empty. */
export const loadDraft = (): ContactDraft | undefined => {
  let stored: Partial<Record<keyof ContactDraft, unknown>> | null;
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as typeof stored;
  } catch {
    return undefined;
  }
  if (!stored || typeof stored !== 'object') return undefined;

  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  const option = (options: readonly string[], value: unknown) =>
    options.find(candidate => candidate === value) ?? '';

  return {
    name: text(stored.name),
    email: text(stored.email),
    company: text(stored.company),
    companyUrl: text(stored.companyUrl),
    location: text(stored.location),
    employment: option(CONTACT_OPTIONS.employment, stored.employment),
    remote: option(CONTACT_OPTIONS.remote, stored.remote),
    business: option(CONTACT_OPTIONS.business, stored.business),
    writtenFirst: stored.writtenFirst === true,
    message: text(stored.message)
  };
};

export const clearDraft = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 保存領域が使えないなら、消すものもない。 / No storage means nothing to remove.
  }
};
