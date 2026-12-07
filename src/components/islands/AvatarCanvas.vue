<script setup lang="ts">
import { onMounted, onUnmounted, shallowRef } from 'vue';

import { VrmCanvas, type CameraInteractionOptions, type VrmExpressions } from 'vue-vrm';

import { useBeatGlitch } from '@/composables/useBeatGlitch';
import { extractFromZip, fetchAsset, fetchVrm } from '@/services/assetLoader';
import { $accessGranted, $audioSettled, getBeatIntensity, startAudio } from '@/stores/audio';

const { vrm, zip, vrma } = defineProps<{
  /** VRM ファイルのパスもしくはID / VRM file path or ID */
  vrm: string;
  /** VRMA ZIP ファイルのパス / VRMA ZIP file path */
  zip: string;
  /** ZIP 内の VRMA ファイルパス / VRMA file path inside the ZIP */
  vrma: string;
}>();

/**
 * ホワイトリスト：.vrma ファイルのみ許可。ディレクトリトラバーサル防止。
 * 許可: サブディレクトリ内のファイル (例: VRMA_MotionPack/vrma/VRMA_01.vrma)
 * Allowlist: Only .vrma files. Prevents directory traversal.
 * Allowed: Files in subdirectories (e.g., VRMA_MotionPack/vrma/VRMA_01.vrma)
 */
const VRMA_FILE_PATTERN = /^(?!.*\.\.)[\w()\s/.-]+\.vrma$/i;

// 表示や操作は vue-vrm に任せる。ここで持つのはデータとグリッチだけ。
// Display and interaction are vue-vrm's job. This component only owns the data and the glitch.
const modelData = shallowRef<ArrayBuffer>();
const animationData = shallowRef<ArrayBuffer>();

/** ドラッグで回すだけ。パンとズームはさせない。 / Drag to orbit only; no pan or zoom. */
const cameraInteraction: CameraInteractionOptions = { enabled: true, pan: false, zoom: false };

/** 表情 / Expressions */
const expressions: VrmExpressions = { relaxed: 0.75 };

const glitch = useBeatGlitch(getBeatIntensity);

/** フェード 1 回の長さ (ms) / Length of one fade (ms) */
const FADE_DURATION = 1800;
/** 表示しておく時間 (ms) / How long the avatar stays shown (ms) */
const SHOWN_DURATION = 10_000;
/** 消えている時間 (ms) / How long the avatar stays hidden (ms) */
const HIDDEN_DURATION = 2000;

/** フェードが終わるまでアニメーションは渡さない。その間は T ポーズのまま。 / Withheld until the fade finishes; T-pose until then. */
let pendingAnimation: ArrayBuffer | undefined;
let disposed = false;
let frame: number | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

/** モデルの読み込み完了（失敗でも解決） / Resolves once the model has loaded (or failed) */
let resolveModel: (loaded: boolean) => void = () => {};
const modelLoaded: Promise<boolean> = new Promise(resolve => (resolveModel = resolve));

/** 音楽の準備完了（失敗でも解決） / Resolves once audio has settled (success or not) */
const audioSettled = () => whenTrue($audioSettled);

/** ストアが true になるまで待つ / Wait until a boolean store becomes true */
const whenTrue = (store: typeof $audioSettled) =>
  new Promise<void>(resolve => {
    const unsubscribe = store.subscribe(value => {
      if (!value) return;
      resolve();
      queueMicrotask(() => unsubscribe());
    });
  });

/** 指定時間待つ / Wait for the given time */
const wait = (ms: number) => new Promise<void>(resolve => (timer = setTimeout(resolve, ms)));

/**
 * フェード進行度を from から to へ動かす。
 * Animate the fade progress from `from` to `to`.
 */
const fade = (from: number, to: number) =>
  new Promise<void>(resolve => {
    const startedAt = performance.now();
    const step = (now: number) => {
      if (disposed) return;
      const t = Math.min(1, (now - startedAt) / FADE_DURATION);
      glitch.setFadeProgress(from + (to - from) * t);
      if (t < 1) frame = requestAnimationFrame(step);
      else resolve();
    };
    frame = requestAnimationFrame(step);
  });

/**
 * 音楽・アバター・アニメーションが揃ったらフェードインし、完了後にすべて再生する。
 * 以降は表示 10 秒 → フェードアウト → 2 秒後にフェードイン を繰り返す。アニメーションと音楽は止めない。
 * Once audio, avatar and animation are all loaded, fade in and then start everything.
 * After that, repeat: shown 10s → fade out → fade in 2s later. Animation and music keep going.
 */
const run = async () => {
  const [loaded] = await Promise.all([modelLoaded, audioSettled()]);
  if (disposed) return;
  if (!loaded) {
    // アバターが出せなくても音楽は鳴らす / Play the music even if the avatar can't be shown
    startAudio();
    return;
  }
  await fade(0, 1);
  if (disposed) return;
  animationData.value = pendingAnimation;
  startAudio();

  while (!disposed) {
    await wait(SHOWN_DURATION);
    if (disposed) return;
    await fade(1, 0);
    if (disposed) return;
    await wait(HIDDEN_DURATION);
    if (disposed) return;
    await fade(0, 1);
  }
};

onUnmounted(() => {
  disposed = true;
  if (frame !== undefined) cancelAnimationFrame(frame);
  clearTimeout(timer);
});

onMounted(async () => {
  void run();
  // ACCESS が押されるまでは何も取りに行かない。
  // Fetch nothing until ACCESS is pressed.
  await whenTrue($accessGranted);
  if (disposed) return;
  // VRM と VRMA ZIP を並列で取りに行く。
  // Fetch the VRM and the VRMA ZIP in parallel.
  try {
    if (!VRMA_FILE_PATTERN.test(vrma)) throw new Error(`Invalid VRMA file name: ${vrma}`);
    const [vrmBuffer, zipBuffer] = await Promise.all([fetchVrm(vrm), fetchAsset(zip)]);
    pendingAnimation = extractFromZip(zipBuffer, vrma);
    modelData.value = vrmBuffer;
  } catch (e) {
    console.error('[AvatarCanvas] init failed:', e);
    resolveModel(false);
  }
});
</script>

<template>
  <!-- ここには、自分のアバターが表示される。 -->
  <!-- This is where my avatar is displayed. -->
  <VrmCanvas
    :model-data="modelData"
    :animation-data="animationData"
    :camera-options="{ fov: 15, near: 0.1, far: 20 }"
    :camera-distance="7"
    :camera-interaction="cameraInteraction"
    :ambient-light="{ color: '#f8f9fa', intensity: 1.2 }"
    :render="glitch.render"
    :expressions="expressions"
    class="avatar-canvas"
    width="min(100%, 56.25vh)"
    bg-transparent
    @renderer:ready="glitch.onReady"
    @resize="glitch.onResize"
    @renderer:dispose="glitch.dispose"
    @model:loaded="resolveModel(true)"
    @model:error="resolveModel(false)"
  />
</template>

<style scoped>
.avatar-canvas {
  /* 3:4 で高さ 75vh 相当。幅は vue-vrm の width で決まる。 */
  /* Equivalent to 3:4 at 75vh tall; the width comes from vue-vrm's width prop. */
  margin-inline: auto;
}
</style>
