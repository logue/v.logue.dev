import { defineWranglerConfig } from 'wrangler/experimental-config';

/**
 * Worker のビルド設定。Worker 自体の設定は cloudflare.config.ts にある。
 * Build settings for the Worker, which itself is configured in cloudflare.config.ts.
 *
 * `cf dev` / `cf build` は Astro を検出すると `astro dev` / `astro build` しか実行せず、アダプターなしでは Worker が
 * ビルドされない。そのため package.json では cf が使う Wrangler のバイナリ（cf-wrangler）を直接呼んでいる。
 * `cf dev` / `cf build` detect Astro and only run `astro dev` / `astro build`, which never builds the Worker without
 * an adapter. package.json therefore calls the Wrangler binary that cf delegates to (cf-wrangler) directly.
 */
export default defineWranglerConfig({
  assetsDirectory: './dist',
  // astro.config.ts の /api プロキシの向き先 / Target of the /api proxy in astro.config.ts
  dev: { port: 8788 },
  types: { generate: false }
});
