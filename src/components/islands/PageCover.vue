<script setup lang="ts">
import { useStore } from '@nanostores/vue';
import { onMounted, onUnmounted, shallowRef } from 'vue';

import { fetchAsset } from '@/services/assetLoader';
import { $isReady, initAudio, startAudio } from '@/stores/audio';

/** シャッターが開くアニメーションの長さ (ms)。CSS の transition と揃えること。 / Shutter animation length (ms). Keep in sync with the CSS transition. */
const OPENING_DURATION = 800;

/**
 * オーディオファイルのパスだけ受け取る。VRM 関連は VrmCanvas の仕事になった。
 * Only receives the audio file path. VRM stuff is now VrmCanvas's problem.
 */
const { audio } = defineProps<{
  /** アセットサーバー上のオーディオファイルパス / Audio file path on the asset server */
  audio: string;
}>();

/** オーディオと VRM 両方の準備が完了したかどうか / Whether both audio and VRM are ready */
const ready = useStore($isReady);
/** カバーを表示しているか。Astro のアイランドには親がいないので自分で消える。 / Whether the cover is shown. Islands have no parent, so it removes itself. */
const visible = shallowRef(true);

const isLoading = shallowRef(true);
const isOpening = shallowRef(false);
let openingTimer: ReturnType<typeof setTimeout> | undefined;

onMounted(async () => {
  // オーディオだけ取りに行く。VRM は向こうが勝手に取ってくる。
  // Only fetching audio. VRM fetches itself over there.
  try {
    void initAudio(await fetchAsset(audio));
    isLoading.value = false;
  } catch (e) {
    // 404 など失敗したら静かに消える。叫んでも誰も聞いてない。
    // On failure (e.g. 404), vanish quietly. Nobody's listening anyway.
    console.warn('[PageCover] Audio fetch failed, dismissing cover:', e);
    visible.value = false;
  }
});

onUnmounted(() => clearTimeout(openingTimer));

/**
 * システムをオンラインにする。カバーを消して本体を露わにする。
 * Bring the system online. Remove the cover and reveal the main body.
 */
const handleAccess = () => {
  if (isOpening.value) return;
  // ユーザー操作のコンテキストで start() する。iOS の AudioContext 解放もここで行われる。
  // Call start() within user gesture context. This is also where iOS AudioContext gets unlocked.
  startAudio();
  isOpening.value = true;
  // アニメーションが終わったらカバーを消す。これもユーザーには見えてないところで静かに行われる。
  // After the animation ends, remove the cover. This also happens quietly, out of sight of the user.
  openingTimer = setTimeout(() => (visible.value = false), OPENING_DURATION);
};
</script>

<template>
  <aside v-if="visible" :class="{ 'is-opening': isOpening }" class="page-cover">
    <div class="shutter-panel">
      <div class="upper-triangle">
        <div class="grid-background"></div>
      </div>
      <div class="lower-triangle">
        <div class="grid-background"></div>
      </div>
      <!-- アニメーションは、左右に裂ける感じで。 -->
    </div>

    <div class="cover-content">
      <!-- 読み込み中の描写 -->
      <!-- Loading depiction -->
      <div v-if="isLoading || !ready" class="cover-heading blink glitch">
        SYSTEM_SYNCHRONIZING...
      </div>

      <div v-else class="action-zone">
        <div class="cover-heading philosophy">
          <p
            lang="ja"
            data-text="何でもできるということは、 自由度が高い という事ではなく、¥nどうとでもなってしまう ということである。"
          >
            何でもできるということは、
            <em class="glitch">自由度が高い</em>
            という事ではなく、
            <br />
            <em class="glitch">どうとでもなってしまう</em>
            ということである。
          </p>
          <p
            lang="en"
            data-text="Having everything at your disposal isn't freedom. It is the inevitability of becoming just... anything."
          >
            Having everything at your disposal isn't
            <em class="glitch">freedom</em>
            .
            <br />
            It is the inevitability of becoming just...
            <em class="glitch">anything</em>
            .
          </p>
          <!-- ちなみに、この哲学的な引用は、マラソンルビコンを思い起こさせる、白と灰色のメッセージで表示される。 --- IGNORE -->
          <!-- By the way, this philosophical quote is displayed as a white and gray message reminiscent of the Marathon Rubicon. --- IGNORE -->
        </div>
        <!-- ここで、ユーザーは ACCESS する。 -->
        <!-- どうせ見えないから、アニメーション中もシステムが起動している感を出すために、背景にグリッドを重ねる。 -->
        <!-- The user grants ACCESS here. -->
        <!-- Since it's invisible anyway, layering a grid in the background to give a sense of the system being active even during the animation. -->
        <button class="access-button" type="button" @click="handleAccess">[ ACCESS ]</button>
      </div>
    </div>
  </aside>
</template>

<style scoped lang="scss">
@use '@carbon/styles/scss/type';

$glitch-interval: 1.5s;

.page-cover {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  // UI シェル（z-index 8000）よりも前に出る。 / Above the UI shell (z-index 8000).
  z-index: 9000;
  // 誰よりも前に立ちたいという、浅ましい自己主張。
  // A shallow self-assertion of wanting to stand in front of everyone.

  // シャッターパネル。z-index 1 = コンテンツ(2)の下、ページ背景の上。
  // Shutter panel. z-index 1 = below content (2), above page background.
  .shutter-panel {
    position: absolute;
    inset: 0;
    z-index: 1;
    pointer-events: none; // アニメーション中に後ろをクリックできるように / Keep interaction through during animation
  }

  // 幕が対角に裂けるための準備。clip-path で三角形に切り抜く。
  // Preparing for the curtains to tear diagonally. Clipped to triangles via clip-path.
  .upper-triangle,
  .lower-triangle {
    position: absolute;
    inset: 0;
    background-color: var(--cds-background);
    transition: transform 0.8s cubic-bezier(0.85, 0, 0.15, 1);
  }

  // 左上の三角形。
  // Upper left triangle.
  .upper-triangle {
    clip-path: polygon(0 0, 100% 0, 0 100%);
  }

  // 右下の三角形。
  // Lower right triangle.
  .lower-triangle {
    clip-path: polygon(100% 0, 100% 100%, 0 100%);
  }

  // グリッド背景。position/inset は Bootstrap utility (position-absolute inset-0) が担う。
  // Grid background. position/inset handled by Bootstrap utilities on the element.
  .grid-background {
    position: absolute;
    inset: 0;
    background-image:
      linear-gradient(rgba(var(--grid-green-rgb), 0.25) 1px, transparent 1px),
      linear-gradient(90deg, rgba(var(--grid-green-rgb), 0.25) 1px, transparent 1px);
    background-size: 3rem 3rem;
    background-color: var(--cds-background);
    // fixed にすることで、シャッターが動いてもグリッドは「背景」に固定される。
    // By setting it to fixed, the grid stays "background" even as the shutters animate.
    background-attachment: fixed;
    pointer-events: none;

    // グリッドがゆっくり動いているように見えるアニメーション。 --- IGNORE ---
    // An animation that makes the grid appear to be moving slowly. --- IGNORE ---
    animation: slide 1s linear infinite;
  }

  .cover-content {
    position: relative;
    z-index: 2;
    text-align: center;
    padding-inline: var(--cds-spacing-05, 1rem);
    font-family: 'Courier New', Courier, monospace;
    transition: opacity 0.4s ease;
  }

  .cover-heading {
    @include type.type-style('fluid-heading-05', true);
    font-family: inherit;
  }

  .philosophy {
    margin-block-end: var(--cds-spacing-07, 2rem);

    font-family: var(--font-lubri), sans-serif;
    color: var(--cds-text-secondary);
    text-transform: none;
    opacity: 0.9;

    // タイトルの引用符は、日本語と英語でそれぞれ適切なものを使う。 --- IGNORE ---
    // セマンティックWebのアクセシビリティの観点から、lang属性を使い分ける。 --- IGNORE ---
    // Use appropriate quotation marks for Japanese and English. --- IGNORE ---
    // Use lang attributes for semantic web accessibility. --- IGNORE ---

    p {
      color: var(--cds-text-secondary);

      & + p {
        margin-block-start: var(--cds-spacing-05, 1rem);
      }

      &[lang='ja'] {
        &::before {
          content: '「';
        }
        &::after {
          content: '」';
        }
      }
      &[lang='en'] {
        &::before {
          content: '“';
        }
        &::after {
          content: '”';
        }
      }
      em {
        color: var(--cds-text-primary);
        font-style: normal;
      }
    }
  }

  .glitch {
    position: relative;
    display: inline-block;
    z-index: 0;
    // text-shadow で RGB ずれを起こす。pseudo-element の詳細度バグと戦うより素直。
    // RGB shift via text-shadow. Saner than fighting pseudo-element specificity nightmares.
    animation: glitch-text $glitch-interval infinite step-end;
  }

  // .blink との同居。両方がアニメーションを主張するので、両方書いてやる。
  // Cohabitation with .blink. Both want their animation, so we list both.
  .blink.glitch {
    animation:
      blink-animation 1s steps(2, start) infinite,
      glitch-text $glitch-interval infinite step-end;
  }

  .blink {
    color: var(--cds-support-warning);
    animation: blink-animation 1s steps(2, start) infinite;
    // そういえば、昔<blink>タグってあったよね。 --- IGNORE ---
    // By the way, there used to be a <blink> tag, didn't there? --- IGNORE ---
  }

  // Carbon のボタン寸法（lg: 3rem）に合わせた、アクセントカラーのアウトラインボタン。
  // Accent-colored outline button sized like Carbon's lg button (3rem).
  .access-button {
    @include type.type-style('body-compact-02');
    min-block-size: 3rem;
    padding-inline: var(--cds-spacing-07, 2rem);
    border: 1px solid var(--arasaka-red);
    color: var(--arasaka-red);
    background: transparent;
    font-family: inherit;
    cursor: pointer;
    transition: all 0.2s;

    &:focus-visible {
      outline: 2px solid var(--cds-focus);
      outline-offset: 2px;
    }

    &:hover {
      background-color: rgba(var(--arasaka-red-rgb), 0.2);
      box-shadow: 0 0 15px rgba(var(--arasaka-red-rgb), 0.8);
    }
  }

  // 発火時：三角形をそれぞれの頂点方向へ飛ばす
  // On trigger: send the triangles flying towards their respective vertices
  &.is-opening {
    .upper-triangle {
      transform: translate(-100%, -100%);
    }

    .lower-triangle {
      transform: translate(100%, 100%);
    }

    .cover-content {
      opacity: 0;
    }
  }
}

// グリッドの描画が追いつかないので一番上のグリッドが正常に表示されないが、
// これはこれで、描画が追いついていないという演出にはなるので良しとしよう。 --- IGNORE ---
// The topmost grid doesn't render properly because it can't keep up,
// but this in itself can be seen as an effect of the rendering not keeping up, so let's just go with it. ---- IGNORE ---
@keyframes slide {
  0% {
    transform: translate3D(0, 0, 0);
  }
  100% {
    transform: translate3D(0, 3rem, 0);
  }
}

@keyframes glitch-text {
  // 一瞬だけ壊れる。そういうキャラだから。
  // Break for just a moment. That's the aesthetic.
  0% {
    opacity: 0;
    transform: translateX(4px);
    text-shadow: none;
  }
  2% {
    opacity: 1;
    transform: translateX(-4px);
    text-shadow: -3px 0 var(--color-ghost-blue);
  }
  4% {
    opacity: 0.5;
    transform: none;
    text-shadow: 3px 0 var(--color-ghost-red);
  }
  6% {
    opacity: 1;
    transform: translateX(-2px);
    text-shadow:
      -3px 0 var(--color-ghost-blue),
      3px 0 var(--color-ghost-red);
  }
  8% {
    transform: none;
    text-shadow: none;
  }
  100% {
    opacity: 1;
    text-shadow: none;
  }
}
</style>
