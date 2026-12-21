import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

import vue from '@astrojs/vue';
import { defineConfig } from 'astro/config';
import { loadEnv, type Plugin } from 'vite-plus';

import icon from 'astro-icon';
import glsl from 'vite-plugin-glsl';
import obfuscatorPlugin from 'vite-plugin-javascript-obfuscator';

const pkg = JSON.parse(readFileSync('./package.json', 'utf-8')) as {
  name: string;
  version: string;
};

const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');

/**
 * クライアント向けビルドだけを難読化する。SSG のプリレンダリング（Node 上）で
 * domainLock / selfDefending が動くとビルドが落ちるので、サーバー側には掛けない。
 * Astro 7 はクライアントを Vite の環境（environment）としてビルドするので applyToEnvironment で絞る。
 * Obfuscate the client build only. Running domainLock / selfDefending during
 * prerendering (on Node) would break the build, so the server side is left alone.
 * Astro 7 builds the client as a Vite environment, hence applyToEnvironment.
 */
const clientObfuscator = (): Plugin => ({
  ...(obfuscatorPlugin({
    // このプラグインを使うとより強固な難読化が行われ、開発ツールをクラッシュさせることができる。 --- IGNORE ---
    // 本来は解析を困難にするためのものだが、今回は演出として使用した。 --- IGNORE ---
    // Using this plugin provides stronger obfuscation and can crash dev tools. --- IGNORE ---
    // Originally intended to make analysis more difficult, but in this case used for performance. --- IGNORE ---
    include: ['src/**/*.ts', 'src/**/*.vue'],
    exclude: [/node_modules/, /polyfill/],
    apply: 'build',
    debugger: false,
    options: {
      optionsPreset: 'default',
      // 動的 import() のパスまで隠すと、Vite が解決できずに実行時に落ちる。隠しすぎも考えものだ。
      // Hiding dynamic import() paths keeps Vite from resolving them and fails at runtime. One can hide too much.
      ignoreImports: true,
      debugProtection: env.VITE_DISABLE_DEVTOOLS !== 'false', // Crash DevTools
      debugProtectionInterval: 4000,
      domainLock: ['v.logue.dev', 'localhost'],
      domainLockRedirectUrl: 'https://github.com/logue/v.logue.dev/issues',
      selfDefending: true
    }
  }) as Plugin),
  applyToEnvironment: environment => environment.name === 'client'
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
    plugins: [glsl(), !import.meta.env.VITE_DISABLE_DEVTOOLS ? clientObfuscator() : undefined],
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
