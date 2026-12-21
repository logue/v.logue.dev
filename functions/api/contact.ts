/**
 * POST /api/contact
 * お問い合わせフォームの送信を受け、Turnstile で人間かを確かめてから、自分宛てにメールで転送する。
 * Receives the contact form, checks Turnstile, then forwards the message to my own inbox by email.
 *
 * 送り先は cloudflare.config.ts の CONTACT_MAIL バインディングで 1 つに固定してある。
 * フォームの値で宛先を変えられないので、踏み台にはならない。
 * The recipient is pinned by the CONTACT_MAIL binding in cloudflare.config.ts.
 * Form values can never change it, so this endpoint cannot be used as a relay.
 */

interface Env {
  /** 自分宛てにだけ送れる send_email バインディング / A send_email binding that can only reach my inbox */
  CONTACT_MAIL: SendEmail;
  /** Turnstile のシークレットキー / Turnstile secret key */
  TURNSTILE_SECRET_KEY: string;
}

interface HandlerContext {
  request: Request;
  env: Env;
}

/** 送信元。Email Service に登録したドメインのアドレスでなければならない。 / Sender; must be on a domain onboarded to Email Service. */
const SENDER = { email: 'contact@logue.dev', name: 'v.logue.dev contact form' };
/** バインディングで固定した宛先と同じもの。 / Same address the binding is pinned to. */
const RECIPIENT = 'logue@hotmail.co.jp';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * 選択肢の値と、メールに書く表記。フロント（src/services/contact.ts）と揃えること。
 * Option values and how they read in the email. Keep in sync with src/services/contact.ts.
 */
const CHOICES = {
  employment: {
    'full-time': 'Full-time employee / 正社員',
    contract: 'Contract (direct) / 業務委託（直接契約）',
    contractor: 'Contractor via EOR or agency / EOR・エージェント経由',
    other: 'Other / その他'
  },
  remote: {
    'fully-remote': 'Fully remote / フルリモート',
    'monthly-office': 'Office a few times a month / 月数回の出社',
    'weekly-office': 'Office every week / 毎週出社',
    onsite: 'On-site at a client / 客先常駐'
  },
  business: {
    product: 'Own product / 自社プロダクト',
    'contract-dev': 'Contract development / 受託開発',
    staffing: 'Staffing, SES or dispatch / 人材派遣・SES',
    other: 'Other / その他'
  }
} as const;

type ChoiceKey = keyof typeof CHOICES;

/** 文字数の上限 / Length limits */
const LIMITS = { short: 200, url: 500, message: 5000 } as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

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

/**
 * 選択肢の値か確かめる。`in` だと toString なども通ってしまうので Object.hasOwn を使う。
 * Check that a value is one of the options. `in` would also accept toString and friends, hence Object.hasOwn.
 */
const choice = <K extends ChoiceKey>(
  key: K,
  value: unknown
): keyof (typeof CHOICES)[K] | undefined =>
  // eslint-disable-next-line security/detect-object-injection -- key is one of the fixed ChoiceKey literals.
  typeof value === 'string' && Object.hasOwn(CHOICES[key], value)
    ? (value as keyof (typeof CHOICES)[K])
    : undefined;

const isHttpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
};

/** Turnstile のトークンを検証する。 / Verify a Turnstile token. */
const verifyTurnstile = async (token: string, secret: string, ip: string | null) => {
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  body.append('idempotency_key', crypto.randomUUID());

  try {
    const res = await fetch(SITEVERIFY_URL, { method: 'POST', body });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean; action?: string };
    return data.success === true && (data.action === undefined || data.action === 'contact');
  } catch {
    // 確かめられないときは通さない。 / If it cannot be checked, it does not pass.
    console.error('[contact] siteverify unreachable');
    return false;
  }
};

/** Origin が同じホストか。壊れた値や "null" は別物として扱う。 / Whether Origin is this host; malformed values and "null" count as foreign. */
const isSameOrigin = (origin: string, requestUrl: string) => {
  try {
    return new URL(origin).host === new URL(requestUrl).host;
  } catch {
    return false;
  }
};

export const onRequestPost = async ({ request, env }: HandlerContext): Promise<Response> => {
  // 別のサイトから投げられたものは受けない。 / Refuse posts from other sites.
  const origin = request.headers.get('Origin');
  if (origin && !isSameOrigin(origin, request.url)) {
    return json({ ok: false, error: 'forbidden' }, 403);
  }

  if (!(request.headers.get('Content-Type') ?? '').includes('application/json')) {
    return json({ ok: false, error: 'unsupported_media_type' }, 415);
  }

  let input: Record<string, unknown>;
  try {
    input = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }

  // 人間には見えない欄。埋まっていたら機械なので、成功したふりをして捨てる。
  // A field humans never see. If it is filled, it is a bot: pretend success and drop it.
  if (oneLine(input.website, LIMITS.short)) return json({ ok: true });

  const name = oneLine(input.name, LIMITS.short);
  const email = oneLine(input.email, LIMITS.short);
  const company = oneLine(input.company, LIMITS.short);
  const companyUrl = oneLine(input.companyUrl, LIMITS.url);
  const location = oneLine(input.location, LIMITS.short);
  const employment = choice('employment', input.employment);
  const remote = choice('remote', input.remote);
  const business = choice('business', input.business);
  const writtenFirst = input.writtenFirst === true;
  const message = multiLine(input.message, LIMITS.message);
  const token = oneLine(input.token, 4096);

  const invalid: string[] = [];
  if (!name) invalid.push('name');
  if (!EMAIL_PATTERN.test(email)) invalid.push('email');
  if (!company) invalid.push('company');
  if (companyUrl && !isHttpUrl(companyUrl)) invalid.push('companyUrl');
  if (!employment) invalid.push('employment');
  if (!remote) invalid.push('remote');
  if (!business) invalid.push('business');
  if (!message) invalid.push('message');
  if (invalid.length > 0) return json({ ok: false, error: 'invalid', fields: invalid }, 400);

  if (
    !token ||
    !(await verifyTurnstile(
      token,
      env.TURNSTILE_SECRET_KEY,
      request.headers.get('CF-Connecting-IP')
    ))
  ) {
    return json({ ok: false, error: 'challenge_failed' }, 403);
  }

  const text = [
    `Name / 名前: ${name}`,
    `Email: ${email}`,
    `Company / 会社: ${company}`,
    `Company URL: ${companyUrl || '-'}`,
    `HQ location / 本社所在地: ${location || '-'}`,
    `Employment / 雇用形態: ${CHOICES.employment[employment!]}`,
    `Remote / 働き方: ${CHOICES.remote[remote!]}`,
    `Business / 事業: ${CHOICES.business[business!]}`,
    `Written first contact OK / 最初は文面で: ${writtenFirst ? 'Yes' : 'No'}`,
    '',
    '----',
    message,
    '----',
    '',
    `Sent from ${new URL(request.url).origin} at ${new Date().toISOString()}`
  ].join('\n');

  try {
    await env.CONTACT_MAIL.send({
      from: SENDER,
      to: RECIPIENT,
      // 返信ボタンで相手に直接返せるように。 / So replying goes straight to the sender.
      replyTo: { email, name },
      subject: `[v.logue.dev] ${company} / ${name}`,
      text
    });
  } catch (err) {
    // 中身（相手のアドレスや本文）はログに出さない。 / Never log the submitted contents.
    const code = err instanceof Error && 'code' in err ? String(err.code) : 'unknown';
    console.error('[contact] send failed:', code);
    return json({ ok: false, error: 'send_failed' }, 502);
  }

  return json({ ok: true });
};
