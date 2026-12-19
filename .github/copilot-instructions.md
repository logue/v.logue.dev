# v.logue.dev — Project Guidelines

Astro（静的出力）+ Vue 3 アイランドのポートフォリオサイト。Cloudflare Workers で配信する。VRM アバターの 3D 表示に、カスタム GLSL シェーダーと音楽連動のグリッチを重ねている。見た目は Carbon Design System（Gray 100 を Cool Gray に寄せたもの）。

コマンドや設定ファイルの一覧は `AGENTS.md`、実際の値は各設定ファイルを正とする。

## Architecture

```
src/
  pages/               index.astro のみ（1 ページ構成）
  layouts/             ShellLayout.astro（全ページ共通の枠）
  components/          静的な部品（.astro）
  components/islands/  クライアントで動く Vue アイランド（.vue）
  composables/         アイランドから切り出したロジック
  services/            アセット取得・音声解析・背景描画・アイコン
  stores/              nanostores（アイランド間の状態共有）
  data/                表示内容（YAML など）
  schemas/             YAML 編集用の JSON Schema
  shader/              GLSL シェーダー
  styles/              Carbon の読み込みとアクセントカラー・フォント
functions/             Cloudflare Worker
  worker.ts            エントリー。/api/* を各ハンドラーに振り分ける
  api/assets/          アセットサーバーのリバースプロキシ（CORS 回避）
  api/vrm/             VRoid Hub から VRM の署名付き URL を取得
  api/auth/            VRoid Hub の OAuth 2.0（PKCE）
```

`/api/*` 以外は `dist/` の静的ファイルがそのまま返る。SSR とアダプターは使わない。

### 起動の流れ

1. `PageCover.vue` がページを覆う。**ACCESS が押されるまでアセットは取得しない**（AudioContext の解放にユーザー操作が要るため）。
2. 押されると `stores/audio.ts` の `$accessGranted` が立ち、音楽・VRM・モーションの取得が始まる。
3. 揃ったらアバターがフェードインし、アニメーションと音楽が始まる。音楽が失敗してもアバターは出し、アバターが失敗しても音楽は鳴らす。

### アバター表示

VRM の描画には [vue-vrm](https://logue.dev/vue-vrm/) を使う。VRM の表示と VRMA モーションの再生を `<VrmCanvas>` ひとつで済ませられる Vue 3 コンポーネントで、Web Component としても使える。

- シーン・カメラ・操作・アニメーションは vue-vrm に任せる。このリポジトリで three.js のシーンを組み直さない。
- モデルとモーションは URL ではなく `ArrayBuffer` で渡す。ファイルの場所をソースに残さないための仕様なので、回避しない。
- ポストエフェクトは `render` プロパティと `renderer:ready` などのイベントで挿し込む。実例は `useBeatGlitch.ts` と `AvatarCanvas.vue`。
- モデルは VRoid Hub API（`/api/vrm/<ID>`）から取得する。`VITE_VROID_AVATAR_ID` が `.vrm` で終わる場合だけ、アセットサーバー（`/api/assets/*`）から取得する（`assetLoader.ts` の `fetchVrm`）。

## Build & Dev

```bash
pnpm install         # 依存関係のインストール
pnpm dev             # Astro の開発サーバー（/api は localhost:8788 に転送）
pnpm dev:functions   # Worker を 8788 番で起動（事前に build が必要）
pnpm dev:wrangler    # ビルドしてから Worker を起動
pnpm build           # 型チェック + astro build
pnpm type-check      # vize check（src/ と functions/）
pnpm lint            # vize lint → annealer → Oxlint → Oxfmt
pnpm run deploy      # ビルドして Cloudflare Workers にデプロイ
```

- `cf build` / `cf deploy` を直接実行しない。Astro と判定されて Worker がビルドされない。理由は `wrangler.config.ts` を参照。
- ESLint・Prettier・Stylelint・`vue-tsc` は使わない。
- テストはまだない。書く場合は Vitest（`vp test`）を使い、外部通信はモックする。

## Conventions

### Astro と Vue

- 動きの要らないものは `.astro`、クライアントで動くものだけ `components/islands/` の `.vue` にする。
- three.js や `window` に触るものは SSR できないので `client:only="vue"` にする。
- アイランドは別々の Vue アプリで、`provide` / `inject` も Pinia も共有できない。状態は nanostores で共有する。
- Vue は `<script setup lang="ts">`。再利用するロジックは `composables/` に切り出す。
- ファイル名は複数語にする（例: `AreaHeader.astro`）。内部モジュールは `../` ではなく `@/` で読み込む。

### データとアイコン

- 実績・ナビ・リンクは `src/data/*.yaml` を編集する。項目を増やすときは `content.config.ts` の Zod と `src/schemas/` の JSON Schema を両方直す。
- アイコンは `services/icons.ts` でビルド時に取り出す。アイコンセットをクライアントに送らない。

### スタイル

- 色は Carbon のトークン（`--cds-*`）を使う。例外は `src/styles/styles.scss` で定義したアクセントカラーとフォントだけ。
- コンポーネント固有のスタイルは、そのファイルの `<style lang="scss">`（Vue では `scoped`）に書く。
- Carbon の Web Components は要素ごとに読み込む。

### TypeScript

- `tsconfig.json` は `src/` と設定ファイル、`functions/tsconfig.json` は Worker 用。ブラウザと Worker の型を混ぜない。
- `noUncheckedIndexedAccess` が有効。厳しさを緩めない。

### Cloudflare Worker

- ルートを増やすときは `functions/api/` にハンドラーを置き、`functions/worker.ts` の `routes` にも登録する。ファイルを置いただけでは動かない。
- `api/assets/[[path]].ts` の `ALLOWED_FILE_RE` はパストラバーサル対策。外さず、拡張子を増やすときは許可リストに足す。
- VRoid Hub のレスポンスは `response.json()` で直接読まない。HTML のエラーページが返ることがあるので、テキストで受けてから `JSON.parse` する。
- VRoid Hub のリフレッシュトークンは使うたびに更新され、KV の `TOKEN_STORE` に保存される。`/api/vrm/<ID>` をテストでむやみに呼ばない。

### 環境変数

| 変数                                                                       | 用途         | 置き場所                                       |
| -------------------------------------------------------------------------- | ------------ | ---------------------------------------------- |
| `VITE_VROID_AVATAR_ID`, `VITE_DISABLE_DEVTOOLS`                            | クライアント | `.env`（ビルド時に埋め込まれ、公開される）     |
| `ASSET_HOST`, `VROID_APP_ID`, `VROID_CLIENT_SECRET`, `VROID_REFRESH_TOKEN` | Worker       | `.dev.vars`（ローカル）、Worker のシークレット |

Worker のシークレットは `cloudflare.config.ts` にも宣言する。`.env` と `.dev.vars` はコミットしない。

### コメント

**日本語と英語を併記**する。技術的な理由は簡潔に正確に書く。それ以外は **シニカルなトーン** で、皮肉や諦念を交えた一言が好ましい。

```ts
// どうせ誰も読まないけど、一応説明しておく。
// Nobody reads this anyway, but here's the explanation.

// 天才的な実装。触るな。壊れる。
// Genius implementation. Don't touch. It will break.
```

## Key Dependencies

| パッケージ                                  | 用途                                             |
| ------------------------------------------- | ------------------------------------------------ |
| `astro` / `@astrojs/vue`                    | 静的サイト生成と Vue アイランド                  |
| `vue-vrm`                                   | VRM アバターの表示と VRMA モーションの再生       |
| `three` / `@pixiv/three-vrm*`               | vue-vrm の土台。直接触るのはポストエフェクトだけ |
| `nanostores` / `@nanostores/vue`            | アイランド間の状態共有                           |
| `@carbon/styles` / `@carbon/web-components` | デザイントークン・グリッド・UI シェル            |
| `fflate`                                    | モーション ZIP の展開                            |
| `@iconify/utils` / `@iconify/vue`           | アイコンの取り出しと描画                         |
| `vite-plus` / `vize`                        | lint・整形・テスト / 型チェックと Vue の lint    |
| `annealer`                                  | HTML / Vue の属性の並べ替え                      |
| `cf` / `wrangler`                           | Worker のデプロイ / ビルドとローカル実行         |

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Imports

Import `defineConfig` from `vite-plus` in `vite.config.ts`. Import test APIs from `vite-plus/test`, for example `import { describe, expect, it } from 'vite-plus/test'`, not from `vitest`. A single `vite-plus` install provides them.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->
