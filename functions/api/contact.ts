import {
  buildContactMail,
  normalizeContact,
  validateContact
  // eslint-disable-next-line import/no-relative-parent-imports -- The Worker has no `@/` alias, and the form must share this code.
} from '../../src/services/contact';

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
/** ContactConfirmModal.vue の useTurnstile に渡す action と揃えること。 / Keep in sync with the action passed to useTurnstile in ContactConfirmModal.vue. */
const TURNSTILE_ACTION = 'contact';
/** トークンの最大長（Turnstile の仕様） / Maximum token length, per Turnstile */
const TOKEN_MAX_LENGTH = 2048;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/**
 * Turnstile のトークンを検証する。別の用途や別のホストで解いたトークンは通さない。
 * 本番のリクエストは本番のホスト名で届くので、localhost で解いたトークンもここで弾かれる。
 * Verify a Turnstile token. Tokens solved for another action or on another host do not pass.
 * Production requests arrive on the production hostname, so tokens solved on localhost are refused too.
 */
const verifyTurnstile = async (
  token: string,
  secret: string,
  ip: string | null,
  hostname: string
) => {
  if (!token || token.length > TOKEN_MAX_LENGTH) return false;

  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);

  try {
    const res = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(10_000)
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean; action?: string; hostname?: string };
    return data.success === true && data.action === TURNSTILE_ACTION && data.hostname === hostname;
  } catch {
    // 確かめられないときは通さない。 / If it cannot be checked, it does not pass.
    console.error('[contact] siteverify unreachable');
    return false;
  }
};

/**
 * Origin が同じホスト名か。壊れた値や "null" は別物として扱う。
 * 開発時は Astro（4321）から Worker（8788）へプロキシされてポートが食い違うので、ポートは比べない。
 * Whether Origin has this hostname; malformed values and "null" count as foreign.
 * Ports are ignored: in development Astro (4321) proxies to the Worker (8788), so they differ.
 */
const isSameOrigin = (origin: string, requestUrl: string) => {
  try {
    return new URL(origin).hostname === new URL(requestUrl).hostname;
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

  const values = normalizeContact(input);

  // 人間には見えない欄。埋まっていたら機械なので、成功したふりをして捨てる。
  // A field humans never see. If it is filled, it is a bot: pretend success and drop it.
  if (values.website) return json({ ok: true });

  const fields = Object.keys(validateContact(values));
  if (fields.length > 0) return json({ ok: false, error: 'invalid', fields }, 400);

  const token = typeof input.token === 'string' ? input.token : '';

  if (
    !(await verifyTurnstile(
      token,
      env.TURNSTILE_SECRET_KEY,
      request.headers.get('CF-Connecting-IP'),
      new URL(request.url).hostname
    ))
  ) {
    return json({ ok: false, error: 'challenge_failed' }, 403);
  }

  try {
    await env.CONTACT_MAIL.send({
      from: SENDER,
      to: RECIPIENT,
      // 返信ボタンで相手に直接返せるように。 / So replying goes straight to the sender.
      replyTo: { email: values.email, name: values.name },
      ...buildContactMail(values)
    });
  } catch (err) {
    // 中身（相手のアドレスや本文）はログに出さない。 / Never log the submitted contents.
    const code = err instanceof Error && 'code' in err ? String(err.code) : 'unknown';
    console.error('[contact] send failed:', code);
    return json({ ok: false, error: 'send_failed' }, 502);
  }

  return json({ ok: true });
};
