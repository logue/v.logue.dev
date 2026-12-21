import { bindings, defineConfig } from 'cf/config';

/**
 * Cloudflare Workers の設定。ビルド側の設定（静的ファイルの場所など）は wrangler.config.ts にある。
 * Cloudflare Workers configuration. Build settings (e.g. the asset directory) live in wrangler.config.ts.
 *
 * @see {@link https://developers.cloudflare.com/cf/projects/cloudflare-config/}
 */
export default defineConfig({
  worker: {
    name: 'v-logue-dev',
    compatibilityDate: '2026-03-23',
    entrypoint: './functions/worker.ts',
    assets: {
      // Pages は 404.html が無いと index.html を返すので、その挙動に合わせる。
      // Pages serves index.html when there is no 404.html; keep that behaviour.
      notFoundHandling: 'single-page-application',
      // これが無いと、ブラウザで /api/auth を開いたときに index.html が返ってしまう。
      // Without this, opening /api/auth in a browser would return index.html.
      runWorkerFirst: ['/api/*']
    },
    observability: {
      enabled: true
    },
    env: {
      TOKEN_STORE: bindings.kv({ id: '01b23552477f4afbbb0243851543457a' }),
      // お問い合わせフォームの転送先。宛先をここで 1 つに固定し、フォームからは変えられないようにする。
      // Where the contact form is forwarded. Pinning the recipient here means the form can never change it.
      // 宛先は Email Routing で認証済みのアドレスでなければならない。
      // The address must be a verified Email Routing destination.
      CONTACT_MAIL: bindings.sendEmail({ destinationAddress: 'logue@hotmail.co.jp' }),
      // 値は .dev.vars（ローカル）と `cf workers secrets`（本番）で管理する。
      // Values live in .dev.vars (local) and `cf workers secrets` (production).
      // ここに宣言したものは必須になり、未設定だとデプロイが失敗する。宣言しないとローカルでは読み込まれない。
      // Secrets declared here are required: deploys fail if unset, and undeclared ones are not loaded locally.
      ASSET_HOST: bindings.secret(),
      VROID_APP_ID: bindings.secret(),
      VROID_CLIENT_SECRET: bindings.secret(),
      VROID_REFRESH_TOKEN: bindings.secret(),
      // お問い合わせフォームの Turnstile / Turnstile for the contact form
      TURNSTILE_SECRET_KEY: bindings.secret()
    }
  }
});
