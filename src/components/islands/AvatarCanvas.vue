<script setup lang="ts">
import { onMounted, shallowRef } from 'vue';

import { VrmCanvas, type CameraInteractionOptions } from 'vue-vrm';

import { useBeatGlitch } from '@/composables/useBeatGlitch';
import { extractFromZip, fetchAsset, fetchVrm } from '@/services/assetLoader';
import { getBeatIntensity, markVrmSettled } from '@/stores/audio';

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

const glitch = useBeatGlitch(getBeatIntensity);

/**
 * ロードが（成否に関わらず）終わったらストアに通知する。失敗してもサイトは開けたいので。
 * Report to the store once loading has settled, success or not. The site should open even on failure.
 */
const settle = () => markVrmSettled();

onMounted(async () => {
  // VRM と VRMA ZIP を並列で取りに行く。
  // Fetch the VRM and the VRMA ZIP in parallel.
  try {
    if (!VRMA_FILE_PATTERN.test(vrma)) throw new Error(`Invalid VRMA file name: ${vrma}`);
    const [vrmBuffer, zipBuffer] = await Promise.all([fetchVrm(vrm), fetchAsset(zip)]);
    animationData.value = extractFromZip(zipBuffer, vrma);
    modelData.value = vrmBuffer;
  } catch (e) {
    console.error('[AvatarCanvas] init failed:', e);
    settle();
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
    :directional-light="{ color: '#fffde7', intensity: 1, position: [0, 1, 2] }"
    :render="glitch.render"
    class="avatar-canvas"
    width="min(100%, 56.25vh)"
    bg-transparent
    @renderer:ready="glitch.onReady"
    @resize="glitch.onResize"
    @renderer:dispose="glitch.dispose"
    @model:loaded="settle"
    @model:error="settle"
  />
</template>

<style scoped>
.avatar-canvas {
  /* 3:4 で高さ 75vh 相当。幅は vue-vrm の width で決まる。 */
  /* Equivalent to 3:4 at 75vh tall; the width comes from vue-vrm's width prop. */
  margin-inline: auto;
}
</style>
