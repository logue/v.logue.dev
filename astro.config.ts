import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

import vue from '@astrojs/vue';
import { defineConfig } from 'astro/config';
import type { Plugin } from 'vite-plus';

import icon from 'astro-icon';
import glsl from 'vite-plugin-glsl';
import { parse } from 'yaml';

const pkg = JSON.parse(readFileSync('./package.json', 'utf-8')) as {
  name: string;
  version: string;
};

/**
 * YAML を JS のモジュールとして import できるようにする。ビルド時に変換するので、パーサーもコメントもクライアントに届かない。
 * Lets YAML be imported as a JS module. Converted at build time, so neither the parser nor the comments reach the client.
 */
const yamlModule = (): Plugin => ({
  name: 'yaml-module',
  transform: {
    filter: { id: /\.yaml$/ },
    handler: code => ({
      code: `export default ${JSON.stringify(parse(code))};`,
      map: null,
      moduleType: 'js'
    })
  }
});

/**
 * Astro Configure
 *
 * @see {@link https://docs.astro.build/en/reference/configuration-reference/}
 */
export default defineConfig({
  site: 'https://v.logue.dev',
  // Cloudflare Workers の静的アセットとして出力。/api/* は functions/worker.ts が処理する。
  // Static output served as Cloudflare Workers assets. /api/* is handled by functions/worker.ts.
  output: 'static',
  integrations: [
    vue({
      devtools: true,
      template: {
        compilerOptions: {
          // Carbon の Web Components を Vue のコンポーネントとして解決させない。
          // Keep Vue from resolving Carbon web components as Vue components.
          isCustomElement: tag => tag.startsWith('cds-')
        }
      }
    }),
    icon()
  ],
  vite: {
    // Astro が既定でクライアントに渡すのは PUBLIC_ だけ。これが無いと VITE_* はアイランドの中で undefined になる。
    // By default Astro only exposes PUBLIC_ to the client; without this, VITE_* is undefined inside islands.
    envPrefix: ['PUBLIC_', 'VITE_'],
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
      // vue-i18n の使わない機能をバンドルから外す。 / Drop unused vue-i18n features from the bundle.
      __VUE_I18N_FULL_INSTALL__: false,
      __VUE_I18N_LEGACY_API__: false,
      __INTLIFY_PROD_DEVTOOLS__: false
    },
    plugins: [glsl(), yamlModule()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '~': fileURLToPath(new URL('./node_modules', import.meta.url))
      }
    },
    server: {
      // /api/* は Worker（functions/worker.ts）。`pnpm dev:functions` で 8788 番に起動しておく。
      // /api/* is the Worker (functions/worker.ts). Run it on port 8788 with `pnpm dev:functions`.
      proxy: { '/api': 'http://localhost:8788' }
    },
    build: {
      target: 'esnext',
      minify: 'oxc'
    }
  }
});
