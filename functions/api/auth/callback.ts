interface Env {
  VROID_APP_ID: string;
  VROID_CLIENT_SECRET: string;
  TOKEN_STORE?: KVNamespace;
}

interface VroidTokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
  scope: string;
  refresh_token: string;
  created_at: number;
}

const USER_AGENT = 'Vroid Fetcher/1.0 (https://v.logue.dev)';

const toErrorMessage = (err: unknown): string => {
  if (err instanceof Error) {
    return `${err.name}: ${err.message}`;
  }
  return String(err);
};

const parseCloudflareBlock = (body: string): { blocked: boolean; rayId?: string } => {
  const blocked =
    body.includes('Attention Required! | Cloudflare') ||
    body.includes('Sorry, you have been blocked');
  if (!blocked) {
    return { blocked: false };
  }
  const rayRegex = /Cloudflare Ray ID:\s*<strong[^>]*>([^<]+)<\/strong>/i;
  const rayMatch = rayRegex.exec(body);
  return { blocked: true, rayId: rayMatch?.[1] };
};

/**
 * トークン応答から、外に見せてよいエラー情報だけを取り出す。
 * 本文にはトークンが入りうるので、そのまま返さない。JSON の解析エラーの文言も本文の断片を含むので使わない。
 * Pick only the error fields that are safe to expose from a token response.
 * The body may hold tokens, so never return it as is. JSON parse errors quote the body too, so drop them.
 */
const toSafeOAuthError = (body: string): { error?: string; error_description?: string } => {
  try {
    const data = JSON.parse(body) as { error?: unknown; error_description?: unknown } | null;
    return {
      error: typeof data?.error === 'string' ? data.error : undefined,
      error_description:
        typeof data?.error_description === 'string' ? data.error_description : undefined
    };
  } catch {
    return {};
  }
};

/**
 * GET /api/auth/callback
 * VRoid Hub から認可コードを受け取り、アクセストークンとリフレッシュトークンに交換する。
 * 取得した refresh_token は KV（TOKEN_STORE）に保存する。画面にもログにも出さない。
 * The refresh_token is stored in KV (TOKEN_STORE); it is never shown or logged.
 */
export const onRequestGet: PagesFunction<Env> = async context => {
  const { env, request } = context;

  // トークンは画面に出さないので、保存先が無いと失われる。認可コードを使う前に確かめる。
  // The token is never shown, so it would be lost without a store. Check before spending the code.
  if (!env.TOKEN_STORE) {
    return new Response('❌ TOKEN_STORE (KV) is not bound. The token cannot be saved.', {
      status: 500,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }

  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');

  if (error) {
    return new Response(`❌ Authorization failed: ${error}`, {
      status: 400,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }

  if (!code) {
    return new Response('❌ Missing authorization code.', {
      status: 400,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }

  // cookie から code_verifier と state を取得して検証
  // Retrieve code_verifier and state from cookies and validate
  const cookieHeader = request.headers.get('Cookie') ?? '';
  const getCookie = (name: string): string | undefined => {
    // ブラウザは "; "（スペース付き）で区切るので、分割してから前後の空白を除く
    // Browsers separate cookies with "; " (with a space), so split and trim each one
    const prefix = `${name}=`;
    return cookieHeader
      .split(';')
      .map(cookie => cookie.trim())
      .find(cookie => cookie.startsWith(prefix))
      ?.slice(prefix.length);
  };

  const savedState = getCookie('vroid_state');
  const codeVerifier = getCookie('vroid_cv');

  const returnedState = url.searchParams.get('state');
  if (!savedState || savedState !== returnedState) {
    return new Response('❌ State mismatch. Possible CSRF attack or session expired.', {
      status: 400,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
  if (!codeVerifier) {
    return new Response('❌ Missing code_verifier cookie. Please restart the auth flow.', {
      status: 400,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }

  // redirect_uri は認可リクエスト時と同じ値 (origin から動的生成) を使う
  // The redirect_uri should match the one used in the authorization request (dynamically generated from the origin)
  const redirectUri = `${new URL(request.url).origin}/api/auth/callback`;

  /** VRoid Hub トークンエンドポイントへのリクエスト / Request to VRoid Hub token endpoint */
  let tokenRes: Response;
  try {
    tokenRes = await fetch('https://hub.vroid.com/oauth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': USER_AGENT,
        'X-Api-Version': '11'
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: env.VROID_APP_ID,
        client_secret: env.VROID_CLIENT_SECRET,
        code,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier
      })
    });
  } catch (err) {
    return new Response(`❌ Token exchange request failed:\n${toErrorMessage(err)}`, {
      status: 502,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }

  const rawTokenBody = await tokenRes.text();
  const contentType = tokenRes.headers.get('Content-Type') ?? '';
  const isJsonLike = contentType.toLowerCase().includes('application/json');
  const cloudflareBlock = parseCloudflareBlock(rawTokenBody);

  // 本文にはトークンが入っているので、ログには出さない。
  // The body contains the tokens, so never log it.
  console.log('[auth/callback] token exchange response:', {
    status: tokenRes.status,
    contentType
  });

  if (!tokenRes.ok) {
    if (cloudflareBlock.blocked) {
      return new Response(
        `❌ Token exchange blocked by Cloudflare on VRoid side.\nRay ID: ${cloudflareBlock.rayId ?? 'unknown'}\nPlease contact VRoid support and provide the Ray ID for allowlisting/inspection.`,
        {
          status: 403,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        }
      );
    }

    return new Response(
      `❌ Token exchange failed with upstream status ${tokenRes.status}.\nContent-Type: ${contentType}\n${JSON.stringify(toSafeOAuthError(rawTokenBody))}`,
      {
        status: 400,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      }
    );
  }

  if (!isJsonLike) {
    if (cloudflareBlock.blocked) {
      return new Response(
        `❌ Token exchange blocked by Cloudflare on VRoid side.\nRay ID: ${cloudflareBlock.rayId ?? 'unknown'}\nPlease contact VRoid support and provide the Ray ID for allowlisting/inspection.`,
        {
          status: 403,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        }
      );
    }

    return new Response(
      `❌ Token exchange returned non-JSON response.\nContent-Type: ${contentType}`,
      {
        status: 400,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      }
    );
  }

  let tokenData: VroidTokenResponse;
  try {
    tokenData = JSON.parse(rawTokenBody) as VroidTokenResponse;
  } catch {
    return new Response('❌ Token exchange returned invalid JSON.', {
      status: 400,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }

  if (!tokenData.refresh_token) {
    return new Response(
      `❌ Token exchange failed: no refresh_token in response.\n${JSON.stringify(toSafeOAuthError(rawTokenBody))}`,
      {
        status: 400,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      }
    );
  }

  // KV にリフレッシュトークンを保存（以降の自動ローテーションに使用）
  // Store the refresh token in KV for future automatic rotation
  await env.TOKEN_STORE.put('vroid_refresh_token', tokenData.refresh_token);

  console.log('[auth/callback] refresh token stored successfully.');

  const successText =
    '✅ Authorization successful.\nThe refresh_token has been saved to the KV store.';

  return new Response(successText, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
};

// さて、ここに書かれているテキストが無事表示できた人間はどれくらいいるかな？ --- IGNORE ---
// 💡ヒント：Vroid Hub のコールバック URL はこの API のエンドポイントを指している必要があるぞ。 --- IGNORE ---

// Now, how many of you were able to successfully display the Text written here? --- IGNORE ---
// 💡Hint: The Vroid Hub callback URL needs to point to this API endpoint. --- IGNORE ---

// logue.remote.out
