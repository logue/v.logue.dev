<script setup lang="ts">
import { useStore } from '@nanostores/vue';
import { computed } from 'vue';

import { Icon } from '@iconify/vue';

import { $audioPlaying, pauseAudio, toggleAudio } from '@/stores/audio';

import type { IconifyIcon } from '@iconify/types';

/**
 * アイコンは @iconify/vue で描く。データは Astro 側でビルド時に取り出して渡す（アイコンセットや API 通信をクライアントに持ち込まないため）。
 * Icons are drawn with @iconify/vue. Their data is extracted at build time by Astro and passed in,
 * so neither the icon sets nor API requests reach the client.
 */
const { icons } = defineProps<{
  icons: Record<'play' | 'pause' | 'note' | 'soundcloud', IconifyIcon>;
}>();

const isPlaying = useStore($audioPlaying);

/** 再生状態に応じた表示内容 / Display content derived from playback state */
const playback = computed(() =>
  isPlaying.value
    ? { title: 'Pause', icon: icons.pause, status: 'NOW PLAYING' }
    : { title: 'Play', icon: icons.play, status: 'PAUSED' }
);
</script>

<template>
  <section class="audio-toast" aria-label="Audio controls">
    <cds-button
      kind="primary"
      size="lg"
      tooltip-alignment="start"
      tooltip-position="top"
      :tooltip-text="playback.title"
      @click="toggleAudio()"
    >
      <!-- eslint-disable-next-line vue/no-deprecated-slot-attribute -- This is a Web Components slot, not a Vue slot. -->
      <Icon slot="icon" :icon="playback.icon" aria-hidden="true" />
    </cds-button>
    <div class="audio-toast__details">
      <p class="audio-toast__status">
        <Icon :icon="icons.note" aria-hidden="true" />
        {{ playback.status }}
      </p>
      <!-- 曲名がハードコーディングされているのは、自分が作曲者だからなのだ。-->
      <!-- The music title is hardcoded because I'm the composer. -->
      <cds-link
        href="https://soundcloud.com/logue256/sets/bgm?si=5a4a228532a24e8c8ad96140f3d120b2&utm_source=clipboard&utm_medium=text&utm_campaign=social_sharing"
        target="_blank"
        rel="noopener noreferrer"
        @click="pauseAudio()"
      >
        speaking anything ya
        <!-- eslint-disable-next-line vue/no-deprecated-slot-attribute -- This is a Web Components slot, not a Vue slot. -->
        <Icon slot="icon" :icon="icons.soundcloud" aria-label="SoundCloud" />
      </cds-link>
    </div>
  </section>
  <!-- 音楽が再生されっぱなしなのは問題なので、再生/一時停止制御を実装。AudioManager の isPlaying で状態を追跡。 -->
  <!-- Since having music play indefinitely can be an issue, I've implemented play/pause controls. The AudioManager's isPlaying tracks the state. -->
</template>

<style scoped lang="scss">
@use '@carbon/styles/scss/motion';
@use '@carbon/styles/scss/spacing' as *;
@use '@carbon/styles/scss/type';
@use '@/styles/effects';

$details-width: 16rem;

.audio-toast {
  position: fixed;
  inset-block-end: $spacing-05;
  inset-inline-start: $spacing-05;
  // Carbonのダイアログのバックドロップよりも手前にしたいが、カバーよりも後ろにしたい
  // I want it to appear in front of the Carbon dialog backdrop, but behind the cover.
  z-index: 9001;
  display: flex;
  border: 1px solid var(--cds-border-subtle);
  background-color: color-mix(in srgb, var(--cds-background) 50%, transparent);
  box-shadow: 0 2px 6px var(--cds-shadow);
  backdrop-filter: blur(6px);
}

// 普段はボタンだけ。必要になった時だけ情報を見せる。たぶん誰も本文は読んでない。
// Only the button by default. Show details only when needed. Nobody reads the body anyway.
// はみ出しを隠すのはここだけ。外側で隠すとボタンのツールチップまで切れる。
// Clip overflow here only; clipping the outer box would cut off the button's tooltip.
.audio-toast__details {
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: 0;
  overflow: hidden;
  white-space: nowrap;
  opacity: 0;
  transition:
    width motion.$duration-moderate-02 motion.motion(standard, productive),
    opacity motion.$duration-moderate-02 motion.motion(standard, productive);

  > * {
    margin-inline: $spacing-05;
  }
}

.audio-toast:is(:hover, :focus-within) .audio-toast__details {
  width: $details-width;
  opacity: 1;
}

.audio-toast__status {
  @include type.type-style('label-01');
  display: flex;
  align-items: center;
  gap: $spacing-02;
  color: var(--color-red);
}

cds-link > svg {
  color: var(--color-soundcloud);
}

cds-link:hover > svg {
  @include effects.chromatic-aberration;
}

// ホバーできない端末では常に開いておく / Always open on devices that can't hover
@media (hover: none) {
  .audio-toast__details {
    width: $details-width;
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .audio-toast__details {
    transition: none;
  }
}
</style>
