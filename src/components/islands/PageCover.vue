<script setup lang="ts">
import { onUnmounted, shallowRef } from 'vue';

import { fetchAsset } from '@/services/assetLoader';
import { grantAccess, initAudio, skipAudio } from '@/stores/audio';

/** シャッターが開くアニメーションの長さ (ms)。CSS の transition と揃えること。 / Shutter animation length (ms). Keep in sync with the CSS transition. */
const OPENING_DURATION = 800;

const { audio } = defineProps<{
  /** アセットサーバー上のオーディオファイルパス / Audio file path on the asset server */
  audio: string;
}>();

/** カバーを表示しているか。Astro のアイランドには親がいないので自分で消える。 / Whether the cover is shown. Islands have no parent, so it removes itself. */
const visible = shallowRef(true);
const isOpening = shallowRef(false);
let openingTimer: ReturnType<typeof setTimeout> | undefined;

onUnmounted(() => clearTimeout(openingTimer));

/**
 * システムをオンラインにする。AudioContext を解放し、アセットの読み込みを始め、カバーを開く。
 * ローディング表示は出さない。揃ったらアバター側がフェードインする。
 * Bring the system online: unlock AudioContext, start loading assets, open the cover.
 * No loading indicator; the avatar fades in once everything has arrived.
 */
const handleAccess = () => {
  if (isOpening.value) return;
  // ユーザー操作のコンテキストで呼ぶ。iOS の AudioContext 解放もここで行われる。
  // Called within the user gesture. This is also where iOS AudioContext gets unlocked.
  grantAccess();
  fetchAsset(audio)
    .then(initAudio)
    .catch((e: unknown) => {
      console.warn('[PageCover] Audio fetch failed:', e);
      // 失敗してもアバターは出したいので、準備完了扱いにする / Mark settled anyway so the avatar still appears
      skipAudio();
    });
  isOpening.value = true;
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
      <!-- ここで、ユーザーは ACCESS する。 -->
      <!-- The user grants ACCESS here. -->
      <button class="access-button" type="button" @click="handleAccess">[ ACCESS ]</button>
    </div>
  </aside>
</template>

<style scoped lang="scss">
@use '@carbon/styles/scss/type';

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
</style>
