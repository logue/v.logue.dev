/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** 開発ツールをクラッシュさせる */
  readonly VITE_DISABLE_DEVTOOLS: string;
  /** VRoid HubのアバターID (必須) - URLの /characters/{id} の部分 */
  readonly VITE_VROID_AVATAR_ID: string;
  /** お問い合わせフォームの Turnstile サイトキー（公開してよい値） */
  readonly VITE_TURNSTILE_SITE_KEY: string;
}

// VROID_* / ASSET_HOST は Worker 側の環境変数。functions/ の Env 型を参照。 --- IGNORE ---
// VROID_* / ASSET_HOST are Worker env vars. See the Env types in functions/. --- IGNORE ---

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.glsl' {
  const source: string;
  export default source;
}

declare module '*.glsl?raw' {
  const source: string;
  export default source;
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<Record<string, never>, Record<string, never>, unknown>;
  export default component;
}
