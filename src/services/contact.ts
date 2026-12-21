/**
 * お問い合わせフォームの値と検証。表示する文言は src/i18n/locales に置く。
 * Contact form values and validation. The wording lives in src/i18n/locales.
 */

/**
 * 選択肢の値。functions/api/contact.ts の CHOICES と揃えること。
 * Option values. Keep them in sync with CHOICES in functions/api/contact.ts.
 */
export const CONTACT_OPTIONS = {
  employment: ['full-time', 'contract', 'contractor', 'other'],
  remote: ['fully-remote', 'monthly-office', 'weekly-office', 'onsite'],
  business: ['product', 'contract-dev', 'staffing', 'other']
} as const;

export interface ContactValues {
  name: string;
  email: string;
  company: string;
  companyUrl: string;
  location: string;
  employment: string;
  remote: string;
  business: string;
  writtenFirst: boolean;
  message: string;
  /** 人間には見えない欄。機械だけが埋める。 / Hidden from humans; only bots fill it in. */
  website: string;
}

/** 検証の対象になる項目 / Fields that can be invalid */
export type ValidatedField = Exclude<keyof ContactValues, 'location' | 'writtenFirst' | 'website'>;

export type InvalidFields = Partial<Record<ValidatedField, true>>;

const isHttpUrl = (value: string) => {
  try {
    return ['https:', 'http:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

/** 直してほしい項目を返す。空なら問題なし。 / Return the fields that need fixing; empty means all good. */
export const validateContact = (values: ContactValues): InvalidFields => {
  const invalid: InvalidFields = {};
  if (!values.name) invalid.name = true;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) invalid.email = true;
  if (!values.company) invalid.company = true;
  if (values.companyUrl && !isHttpUrl(values.companyUrl)) invalid.companyUrl = true;
  if (!values.employment) invalid.employment = true;
  if (!values.remote) invalid.remote = true;
  if (!values.business) invalid.business = true;
  if (!values.message) invalid.message = true;
  return invalid;
};
