/**
 * お問い合わせフォームの値・検証・メールの組み立て。表示する文言は src/i18n/locales に置く。
 * 確認画面と実際のメールが食い違わないよう、functions/api/contact.ts からも読み込む。
 * そのため DOM と `@/` エイリアスには頼らないこと。
 * Contact form values, validation and the email itself. The wording lives in src/i18n/locales.
 * functions/api/contact.ts imports this too, so the confirmation always matches the email sent.
 * Do not rely on the DOM or the `@/` alias here.
 */

export interface ContactValues {
  name: string;
  email: string;
  url: string;
  message: string;
  /** 人間には見えない欄。機械だけが埋める。 / Hidden from humans; only bots fill it in. */
  website: string;
}

/** 検証の対象になる項目 / Fields that can be invalid */
export type ValidatedField = Exclude<keyof ContactValues, 'website'>;

export type InvalidFields = Partial<Record<ValidatedField, true>>;

/** 文字数の上限 / Length limits */
export const CONTACT_LIMITS = { short: 200, url: 500, message: 5000 } as const;

/**
 * 改行と制御文字を落とした 1 行の文字列にする。件名や表示名にそのまま入れても、ヘッダーが増えないようにするため。
 * Collapse to one line without control characters, so it can never add headers when used in a subject or name.
 */
const oneLine = (value: unknown, max: number): string =>
  typeof value === 'string'
    ? value
        // eslint-disable-next-line no-control-regex -- Stripping control characters is the point here.
        .replace(/[\u0000-\u001f\u007f]+/g, ' ')
        .trim()
        .slice(0, max)
    : '';

/** 本文用。改行は残し、それ以外の制御文字を落とす。 / For the body: keep newlines, drop other control characters. */
const multiLine = (value: unknown, max: number): string =>
  typeof value === 'string'
    ? value
        .replace(/\r\n?/g, '\n')
        // eslint-disable-next-line no-control-regex -- Stripping control characters is the point here.
        .replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ')
        .trim()
        .slice(0, max)
    : '';

/** 入力を、メールに載せてよい形に整える。 / Clean raw input into values that are safe to put in the email. */
export const normalizeContact = (
  input: Partial<Record<keyof ContactValues, unknown>>
): ContactValues => ({
  name: oneLine(input.name, CONTACT_LIMITS.short),
  email: oneLine(input.email, CONTACT_LIMITS.short),
  url: oneLine(input.url, CONTACT_LIMITS.url),
  message: multiLine(input.message, CONTACT_LIMITS.message),
  website: oneLine(input.website, CONTACT_LIMITS.short)
});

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
  if (values.url && !isHttpUrl(values.url)) invalid.url = true;
  if (!values.message) invalid.message = true;
  return invalid;
};

/** 実際に送るメールの件名と本文 / Subject and body of the email as sent */
export const buildContactMail = ({ name, email, url, message }: ContactValues) => ({
  subject: `[v.logue.dev] ${name}`,
  text: [
    `Name / 名前: ${name}`,
    `Email: ${email}`,
    ...(url ? [`URL: ${url}`] : []),
    '',
    '----',
    message
  ].join('\n')
});
