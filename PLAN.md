# PLAN: Astro への移行

v.logue.dev（Vue 3 + Vite+ + Bootstrap の SPA）を Astro で作り直すための計画。

## ゴール

1. **Astro 移行** — 静的に出せる部分は Astro コンポーネントにし、動きが要る部分だけ Vue アイランドとして残す。
2. **Bootstrap → Carbon Design System（Web Components 版）**
   - 使うのは **グリッドと UI シェル**（`cds-header` など）だけ。
   - 色やフォントは **今のもの（`--hud-cyan`、`--konpeki-deep`、OCR-A、WDXL Lubrifont など）をそのまま使う**。Carbon のテーマトークンでは上書きしない。
3. **VRM 表示を vue-vrm に置き換える** — 自前の `useVrmLoader` / `useThreeScene` / `useDragRotation` をやめる。
4. **プロジェクトマニュアル用モーダル** — `<dialog>` で各プロジェクトのマニュアルサイトへのリンクを出す。
   - リンクは **Astro Content Collections（YAML）** で定義する。
   - モーダル内のフォントは **IBM Plex（Sans / Sans JP / Mono）**。
   - デザインは **すりガラス**（`backdrop-filter`）で、**ダークモード・ライトモード** の両方に対応する。

## 今回やらないこと

- 演出（グリッチ、ELF コード、スキャンライン、カバー、オーディオ）の見た目の変更。移植はするが、デザインは変えない。
- Cloudflare Pages Functions（`functions/api/**`）の書き直し。そのまま残す。
- コンテンツ（実績・リード文）の書き直し。

---

## 1. 技術構成

| 項目           | 今                                            | 移行後                                                        |
| -------------- | --------------------------------------------- | ------------------------------------------------------------- |
| フレームワーク | Vue 3 SPA + Vue Router + Pinia                | Astro（SSG）+ `@astrojs/vue` アイランド                       |
| ルーティング   | `src/router/index.ts`                         | `src/pages/*.astro`（ファイルベース）                         |
| 状態共有       | Pinia（`useAppStore`）                        | `nanostores`（アイランドをまたいで共有するため）※1            |
| UI             | Bootstrap 5（SCSS 部分 import）               | `@carbon/web-components`（UI シェル）+ `@carbon/grid`（SCSS） |
| VRM            | three + @pixiv/three-vrm を自前で組む         | vue-vrm                                                       |
| デプロイ       | Cloudflare Pages（`@cloudflare/vite-plugin`） | Cloudflare Pages（静的出力 + 今の `functions/`）※2            |
| Lint / Format  | Vite+（Oxlint / Oxfmt）、vize                 | Oxlint / Oxfmt は続投。`.astro` の型チェックは `astro check`  |

※1 Astro のアイランドはそれぞれ別の Vue アプリとしてマウントされるので、Pinia のストアはアイランド間で共有されない。Astro が公式に勧めている nanostores（`@nanostores/vue`）に置き換える。

※2 SSR は不要なので `output: 'static'` にする。`functions/` は Pages の仕組みでそのまま動く。`@astrojs/cloudflare` アダプターは入れない。

### 先に確認すること（作業開始前）

- [ ] **`vp create create-astro` の雛形の中身。** dev / build / lint / fmt / test がどのコマンドで動くか、lint・fmt・staged の設定をどのファイルに書く構成か、を確認する。今の `vite.config.ts` の設定はその置き場所に移す。
- [ ] **Vapor モード SFC が `@astrojs/vue` で使えるか。** 使えなければ、アイランドは通常の `<script setup lang="ts">` で書き、AGENTS.md に例外として書いておく。
- [ ] **vize が Astro 構成で使えるか。** 使えなければ型チェックは `astro check` に寄せる。
- [ ] **vue-vrm の API と対応範囲。** VRM 1.0、VRMA アニメーション、ZIP の中の `.vrma` を Blob URL で渡せるか、ドラッグ回転があるか。renderer / scene / camera はインスタンス API で取れることを確認済み。残りは、描画ループを EffectComposer に差し替える方法（4.5 章）。足りない部分は薄いラッパーで補う。
- [ ] **`@carbon/web-components` の SSR。** Lit 製なので、サーバー側では描画されず、クライアントでカスタム要素が定義される。シェルの FOUC（スタイルが当たる前のちらつき）対策が要るか確認する。

---

## 2. ディレクトリ構成（案）

```
src/
  pages/
    index.astro              # 今の IndexPage.vue
  layouts/
    BaseLayout.astro         # 今の App.vue（シェル・演出レイヤー・<head>）
  components/
    AreaHeader.astro         # cds-header ベース
    AreaFooter.astro
    AchievementCard.astro    # 今の CardComponent.vue（名前は複数語にする）
    SocialLinks.astro
    ProjectManualDialog.astro  # <dialog> モーダル
    islands/                 # クライアントで動く Vue コンポーネント
      PageCover.vue
      AudioToast.vue
      VrmViewer.vue          # vue-vrm のラッパー
      LayerGlitch.vue
      LayerElfCode.vue
      LayerScanline.vue
  content/
    projects/                # マニュアルリンクの YAML（下記）
  content.config.ts          # コレクションの定義
  stores/
    appStore.ts              # nanostores（UI の状態だけ。4.5 章）
  services/                  # AudioManager / assetLoader（そのまま移す）
  styles/
    tokens.css               # 今の色・フォント変数（Bootstrap から切り離す）
    carbon-grid.scss         # @carbon/grid だけ読み込む
    glass-dialog.css
  assets/ shader/            # そのまま
functions/                   # そのまま
public/                      # そのまま
```

`src/router`、`src/main.ts`、`src/App.vue`、`index.html`、`src/styles/bootstrap.scss` は消す。

---

## 3. Carbon の使い方（グリッドとシェルだけ）

- パッケージ：`@carbon/web-components`（UI シェルの要素だけを個別に import）、`@carbon/grid`（SCSS）
- **グリッド**：`@carbon/grid` の `css-grid` mixin を使い、`.cds--css-grid` / `.cds--col-span-*` クラスでレイアウトする。今の `container` / `row` / `col` / `d-flex` は、これと少しの自作ユーティリティ CSS に置き換える。
- **シェル**：`cds-header`、`cds-header-name`、`cds-header-global-action` などを `AreaHeader.astro` で使う。
- **色・フォントを Carbon に変えさせない**
  - Carbon のテーマ（`@carbon/styles` の `theme` / `type`）は読み込まない。
  - シェル部品の色は、Carbon のカスタムプロパティ（`--cds-background`、`--cds-text-primary`、`--cds-border-subtle` など）に、今の色変数を割り当てて合わせる。
  - フォントは `--font-ocra` / `--font-lubri` をそのまま使う。IBM Plex を使うのはモーダルの中だけ。
- Bootstrap のユーティリティで置き換えが必要なもの（`min-vh-100`、`flex-grow-1`、`text-center`、`opacity-*`、`z-1`、`inset-0` など）は、`src/styles/utilities.css` に必要な分だけ書く。

---

## 4. VRM（vue-vrm）

- `VrmViewer.vue` を `client:only="vue"` で読み込む（three.js は SSR できないため）。
- 今の `assetLoader.ts`（`resolveVrmUrl`、`fetchAsset`）と `functions/api/vrm/[avatar_id].ts` はそのまま使う。取れた URL や Blob を vue-vrm に渡す。
- 今のパラメータを引き継ぐ：カメラ（fov 15、位置 `0, 0.5, 7`）、ライト、キャンバスの比率 3:4・高さ 75vh、VRMA の `VRMA_01.vrma`。
- 読み込みが終わったら（失敗しても）`vrmSettled` ストアを `true` にする。カバーの ACCESS ボタンを有効にするため。
- オーディオのビートに合わせた演出（`getBeatIntensity`）は、vue-vrm の毎フレームフックで再現する。フックがなければラッパー側で `requestAnimationFrame` を回す。
- 置き換えたら `useVrmLoader.ts`、`useThreeScene.ts`、`useDragRotation.ts` を消す。シェーダー（`src/shader/*`）がまだ必要か確認する。

---

## 4.5 Pinia をやめた後の状態共有（オーディオとグリッチ）

Pinia が使えないので、`useAppStore` の役割を分けて置き換える。今のストアの中身は、性質の違う 2 種類に分かれる。

| 種類                            | 中身                                                      | 読む頻度                  | 置き換え先                                               |
| ------------------------------- | --------------------------------------------------------- | ------------------------- | -------------------------------------------------------- |
| UI の状態（画面に反映するもの） | `audioSettled`、`vrmSettled`、`isReady`、`isAudioPlaying` | 変わったときだけ          | nanostores の `atom` / `computed`                        |
| 毎フレーム読む値                | `getBeatIntensity()`（AnalyserNode の値）                 | 毎フレーム（約 60 回/秒） | **ストアに入れない**。モジュールのシングルトンを直接呼ぶ |

### 前提：モジュールはアイランド間で共有される

Astro のアイランドは別々の Vue アプリとしてマウントされるが、ブラウザで読み込まれる JS モジュールは 1 つだけ（同じ URL のモジュールは 1 回しか実行されない）。なので、**モジュールのトップレベルで作ったインスタンスは、どのアイランドから import しても同じもの**になる。Pinia が担っていた「1 つのインスタンスを共有する」部分は、これで置き換えられる。

### オーディオ

`src/services/audio.ts`（`AudioManager` のシングルトンを持つモジュール）

```ts
import { atom, computed } from 'nanostores';

import { AudioManager } from '@/services/AudioManager';

// AudioContext は SSR では作れないので、最初に使うときに作る
let mgr: AudioManager | undefined;
const getMgr = () => (mgr ??= new AudioManager());

export const $audioSettled = atom(false);
export const $vrmSettled = atom(false);
export const $audioPlaying = atom(false);
export const $isReady = computed([$audioSettled, $vrmSettled], (a, v) => a && v);

export async function initAudio(buffer: ArrayBuffer) {
  /* 今の initAudio と同じ */
}
export function startAudio() {
  /* ユーザー操作の中で呼ぶ（iOS の AudioContext 解放） */
}
export async function toggleAudio() {
  /* ... */
}

/** 毎フレーム呼ぶ。リアクティブにはしない */
export const getBeatIntensity = () => mgr?.getBeatIntensity() ?? 0;
```

- Vue の中では `@nanostores/vue` の `useStore($isReady)` で読む（`PageCover`、`AudioToast`、`SocialLinks`）。
- `getBeatIntensity` は、今と同じ「呼ばれたら値を返す」関数のまま。60fps の値をストアに入れると、毎フレーム購読者に通知が飛んで無駄なので入れない。
- `AudioManager.ts` 本体はほぼそのまま使える。変えるのは、コンストラクタで `AudioContext` を作るのを遅らせる点だけ（ビルド時のプリレンダリングで落ちないようにするため）。
- 今の `useAppStore` 内の「`AudioManager` を外に出さず、必要な操作だけ公開する」という方針は、モジュールから `mgr` を export しないことで守る。

### アバターのグリッチ

今は `useThreeScene` が EffectComposer にグリッチ用の ShaderPass（`src/shader/*.glsl`）を挿し、毎フレーム `getBeatIntensity()` から `uIntensity` / `uTime` を更新している。vue-vrm に移ると three のシーンを自分で組まなくなるので、**このポストエフェクトをどこに挿すか**が問題になる。

方針：**vue-vrm のインスタンス API（`getRenderer()` / `getScene()` / `getCamera()`）で three のオブジェクトを取り、今のグリッチを EffectComposer で挿す。**（API：<https://logue.dev/vue-vrm/ja/api/instance.md>、型は `VrmCanvasExposed`）

- テンプレート ref から `getRenderer()`、`getScene()`、`getCamera()` を取り、EffectComposer（RenderPass + 今のグリッチ用 ShaderPass、`src/shader/*.glsl`）を組む。
- **取れるタイミングと寿命**：renderer はマウント後、scene / camera / VRM はモデルの読み込み後に取れる。それまでは `undefined`。また、これらはコンポーネントが持っていて、モデルの差し替えやアンマウントで破棄される。なので参照を持ち続けず、読み込み完了時に EffectComposer を作り、差し替え・アンマウント時に `composer.dispose()` する。
- 毎フレーム `getBeatIntensity()` を読んで `uIntensity` / `uTime` を更新する。ビートの計算（`attack = min(1, beat * 2.2)` など）とリサイズ時の `uResolution` 更新は、今の `useThreeScene` からそのまま移す。
- グリッチ部分は `useBeatGlitch(vrmRef, getBeatIntensity)` のような composable にまとめ、VRM の表示とは切り離す。
- **未解決：描画ループ。** インスタンス API には描画ループを止める・差し替える手段や、毎フレームのフックが載っていない。vue-vrm 自身が毎フレーム `renderer.render(scene, camera)` で描くので、そのままでは EffectComposer の出力が上書きされるか、二重に描画される。対応案（上ほど優先）：
  1. **vue-vrm 側に機能を足す（採用）**。描画関数を差し替える `render` prop（引数に renderer / scene / camera / delta）と、`resize` 通知を足してもらう。グリッチ側は `render` の中で uniform を更新して `composer.render(delta)` を呼ぶ。vue-vrm のリリースを待ってから手順 6 に入る。
  2. vue-vrm の `llms-full.txt` などを見て、ドキュメントに載っていない方法がないか確認する。
  3. 取得した renderer の `render` をラップして、vue-vrm の呼び出しを `composer.render()` に振り替える。動くが内部実装に依存するので、最後の手段にする。

上の方法がどれも使えなかった場合の代わりの案：

- vue-vrm のキャンバスを入力テクスチャにして、上に重ねた別の WebGL キャンバスで今のシェーダーをかける（描画が 1 パス増える）。
- それも無理なら、vue-vrm はモデルとアニメーションの読み込みだけに使い、描画は今の `useThreeScene` を残す。

## 5. プロジェクトマニュアルのモーダル

### 5.1 データ定義（Content Collections + YAML）

`src/content.config.ts`

```ts
import { glob } from 'astro/loaders';

import { defineCollection, z } from 'astro:content';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/projects' }),
  schema: z.object({
    name: z.string(),
    description: z.string().optional(),
    manual: z.string().url(), // マニュアルサイトの URL
    repository: z.string().url().optional(),
    tags: z.array(z.string()).default([]),
    order: z.number().default(0) // 表示順
  })
});

export const collections = { projects };
```

`src/content/projects/vue-codemirror6.yaml`（例）

```yaml
name: vue-codemirror6
description: CodeMirror 6 component for Vue 2/3
manual: https://example.com/vue-codemirror6/
repository: https://github.com/logue/vue-codemirror6
tags: [vue, editor]
order: 1
```

1 プロジェクト 1 ファイルにする（並べ替えや追加の差分が見やすいため）。1 ファイルにまとめたい場合は `file('src/content/projects.yaml')` ローダーに切り替えられる。

### 5.2 コンポーネント

- `ProjectManualDialog.astro`：`getCollection('projects')` を `order` で並べ、`<dialog>` の中にリンク一覧を出す。
- 開くボタン（ヘッダーの `cds-header-global-action`、または実績カード）から `dialog.showModal()` を呼ぶ。数行の `<script>` で済むので、Vue アイランドにはしない。
- アクセシビリティ：`aria-labelledby` で見出しを指す。Esc で閉じる（`<dialog>` の標準動作）、背景クリックで閉じる、閉じた後は開いたボタンにフォーカスを戻す。外部リンクには `rel="noopener"` を付け、外部サイトに飛ぶことを示す。

### 5.3 見た目

- **フォント**：IBM Plex（Sans / Sans JP / Mono）は **Carbon 標準の仕組み**（`@carbon/styles` の font-face。中身は `@ibm/plex-*` パッケージ）で読み込む。`@fontsource/*` は使わない。
  - Carbon の `@font-face` は `unicode-range` で細かく分割されているので、実際に表示された文字の範囲のファイルしかダウンロードされない。
  - `font-family` を指定するのはモーダルの中だけ。そのため、モーダルを開くまでブラウザは Plex を取りに行かない。
  - 読み込みが開く瞬間に重なっても、開閉のフェードの中で切り替わるので演出上は目立たない。ちらつきが気になる場合は `font-display: swap` のままにするか、開くボタンのホバー時に `document.fonts.load()` で先読みする。
  - 読み込むのは使うウェイトだけ（例：400 / 600）。Carbon のテーマやタイプのトークンは読み込まない（3 章の方針どおり）。
  - 作業前に、Carbon の font-face を「ウェイトを絞り、テーマ抜きで」読み込めるか、`@carbon/styles/scss/fonts` の設定項目を確認する。
- **すりガラス**
  - パネル：半透明の背景 + `backdrop-filter: blur(20px) saturate(160%)`（`-webkit-` も付ける）、薄い境界線、ぼかした影
  - `::backdrop`：暗めのオーバーレイ + 弱いブラー
  - `backdrop-filter` が効かないブラウザでは、`@supports not (backdrop-filter: blur(1px))` で不透明に近い背景にする。
- **ダーク / ライト**
  - `light-dark()` と `color-scheme: light dark` でトークンを定義し、`prefers-color-scheme` に従う。
  - サイト本体はダーク固定なので、モーダルだけがライトになることがある。その場合もアクセント色（`--hud-cyan` など）のコントラストが足りるよう、ライト用のアクセント色を別に用意する。
- **動き**：`@starting-style` と `transition-behavior: allow-discrete` で開閉時にフェードとスケール。`prefers-reduced-motion` のときは止める。

---

## 6. 作業の順番

PR はそれぞれ 400 行前後に収まるように分ける。

1. **下準備**：上の「先に確認すること」を検証する（作業ブランチで小さく試す）。結果を受けてこの計画を直す。
2. **Astro の土台（`vp create create-astro` で作り直す）**
   1. 作業ブランチを切り、リポジトリの外（スクラッチ用ディレクトリ）で `vp create create-astro` を実行して雛形を作る。
   2. リポジトリ内の今のアプリのファイル（`src/`、`index.html`、`vite.config.ts`、`tsconfig*.json`、`env.d.ts` など）を消し、雛形の中身を上書きコピーする。git の履歴はこのリポジトリに残す。
   3. 今のリポジトリから必要なものを戻す・移す：`src/services`、`src/assets`、`src/shader`、`functions/`、`public/`、`wrangler.jsonc`、`.vite-hooks/`、`taze.config.ts`、`pnpm-workspace.yaml` の設定、`vite.config.ts` の lint・fmt・staged 設定、`package.json` のメタ情報（name / version / author / repository など）、`AGENTS.md` などのドキュメント類。
   4. `@astrojs/vue` を追加し、`BaseLayout.astro` と空の `index.astro` で表示できるところまで確認する。
   - この PR は差分が大きくなるので、400 行の目安を超えてよいことにする。消したアプリ本体は後の手順で移植するので、この時点ではトップページが空でよい。
3. **スタイルの切り離し**：`bootstrap.scss` から色とフォントの変数を `tokens.css` に移す。`@carbon/grid` と自作ユーティリティを入れる。
4. **静的部分の移植**：ヘッダー（Carbon シェル）、フッター、実績カード、SNS リンク、トップページの本文。
5. **演出アイランドの移植**：カバー、オーディオ、グリッチ、ELF コード、スキャンライン。状態は 4.5 章の方針で移す（UI の状態は nanostores、ビートの値はモジュールのシングルトン）。
6. **VRM を vue-vrm に置き換える**。
7. **マニュアルのモーダル**：コレクション定義、YAML、`<dialog>`、すりガラスのスタイル、IBM Plex。
8. **後片付け**：Bootstrap、Vue Router、Pinia、three を直接使うための依存、使わなくなったコードを消す。`AGENTS.md`、`README.md`、`.github/copilot-instructions.md`、`llms.txt` を新しい構成に合わせて直す。

## 7. 確認方法

- `astro check`、Oxlint、Oxfmt がエラーなしで通る。
- `astro build` で `dist/` が出力され、`wrangler pages dev dist` で `/api/vrm/*` などの Functions も含めて動く。
- 目で見て確認：今のサイトとスクリーンショットを並べて、色・フォント・レイアウトが変わっていないこと（ヘッダーは Carbon のシェルに変わる）。
- モーダル：OS のダーク / ライトを切り替えて両方確認する。Safari（`-webkit-backdrop-filter`）と Firefox でも確認する。キーボードだけで開く・移動する・閉じるができること。
- Playwright で E2E：カバー → ACCESS → VRM が表示される → モーダルが開き、YAML に書いたリンクが全部出る。
- Lighthouse：パフォーマンスとアクセシビリティが今より下がらないこと。

## 8. リスク

| リスク                                       | 対策                                                                                                                                                |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vite+ と Astro の CLI がぶつかる             | dev / build は Astro CLI、lint / fmt / test は `vp`、と役割を分ける。雛形（`vp create create-astro`）の構成を基準にし、今の設定はそこへ合わせて移す |
| Vapor モードが使えない                       | 通常の SFC にして、AGENTS.md に例外として書く                                                                                                       |
| vue-vrm の機能が足りない（VRMA、ビート連動） | ラッパーで補う。どうしても無理なら今の composable を残す                                                                                            |
| Carbon シェルの FOUC やスタイル衝突          | 必要な要素だけ import し、`:not(:defined)` で定義前は隠す                                                                                           |
| IBM Plex Sans JP が重い                      | Carbon の font-face（`unicode-range` で分割）を使い、Plex を指定するのはモーダルの中だけにする。開いた瞬間の読み込みは開閉のフェードで目立たない    |
| ダーク固定の本体とライトのモーダルが合わない | ライト用のアクセント色を別に用意し、コントラスト比 4.5:1 以上を確認する                                                                             |
