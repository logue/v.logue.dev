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
  <div class="audio-toast-container">
    <section class="audio-toast" aria-label="Audio controls">
      <button
        class="audio-control"
        :title="playback.title"
        type="button"
        :aria-label="playback.title"
        @click="toggleAudio()"
      >
        <Icon class="icon" :icon="playback.icon" aria-hidden="true" />
      </button>
      <div class="audio-toast-content">
        <div class="audio-toast-header">
          <Icon class="icon" :icon="icons.note" aria-hidden="true" />
          <strong class="audio-toast-state">{{ playback.status }}</strong>
        </div>
        <div class="audio-toast-body">
          <!-- 曲名がハードコーディングされているのは、自分が作曲者だからなのだ。-->
          <!-- The music title is hardcoded because I'm the composer. -->
          <span class="audio-toast-title">speaking anything ya</span>
          <a
            class="soundcloud-link"
            href="https://soundcloud.com/logue256/sets/bgm?si=5a4a228532a24e8c8ad96140f3d120b2&utm_source=clipboard&utm_medium=text&utm_campaign=social_sharing"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="SoundCloud"
            @click="pauseAudio()"
          >
            <Icon class="icon" :icon="icons.soundcloud" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  </div>
  <!-- 音楽が再生されっぱなしなのは問題なので、再生/一時停止制御を実装。AudioManager の isPlaying で状態を追跡。 -->
  <!-- Since having music play indefinitely can be an issue, I've implemented play/pause controls. The AudioManager's isPlaying tracks the state. -->
</template>

<style scoped lang="scss">
.audio-toast-container {
  position: fixed;
  inset-block-end: 0;
  inset-inline-start: 0;
  z-index: 8000;
  padding: var(--cds-spacing-05, 1rem);
}

.icon {
  display: inline-flex;
}

.audio-toast {
  display: flex;
  align-items: center;
  gap: var(--cds-spacing-03, 0.5rem);
  height: 3rem;
  width: 3rem;
  overflow: hidden;
  border: 1px solid var(--cds-border-subtle);
  background: color-mix(in srgb, var(--cds-background) 50%, transparent);
  background-blend-mode: multiply;
  box-shadow: 0 2px 6px var(--cds-shadow);
  backdrop-filter: blur(6px);
  transition:
    width 0.24s ease,
    background-color 0.24s ease;

  // 普段はボタンだけ。必要になった時だけ情報を見せる。たぶん誰も本文は読んでない。
  // Only the button by default. Show details only when needed. Nobody reads the body anyway.
  &:hover,
  &:focus-within {
    width: min(22rem, calc(100vw - 2rem));
    background: color-mix(in srgb, var(--cds-background) 50%, transparent);
    background-blend-mode: multiply;
  }
}

.audio-toast-state {
  color: var(--color-red);
}

.audio-control {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 3rem;
  min-width: 3rem;
  height: 3rem;
  border: 0;
  background-color: var(--cds-button-primary);
  font-size: 1.25rem;
  color: var(--cds-text-on-color);
  cursor: pointer;
  box-shadow: 0 2px 6px var(--cds-shadow);

  &:hover {
    background-color: var(--cds-button-primary-hover);
  }

  &:focus-visible {
    outline: 2px solid var(--cds-focus);
    outline-offset: 2px;
  }
}

.audio-toast-header {
  display: flex;
  align-items: center;
  gap: var(--cds-spacing-03, 0.5rem);
}

.audio-toast-content {
  flex: 1;
  min-width: 0;
  opacity: 0;
  transform: translateX(-0.25rem);
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}

.audio-toast:hover .audio-toast-content,
.audio-toast:focus-within .audio-toast-content {
  opacity: 1;
  transform: translateX(0);
}

.audio-toast-body {
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--cds-text-primary);
  white-space: nowrap;
}

.soundcloud-link {
  margin-inline-start: var(--cds-spacing-03, 0.5rem);
  // SoundCloud のブランドカラー（アクセント扱い） / SoundCloud brand color (as an accent)
  color: #ff5500;
  opacity: 0.8;
  transition: opacity 0.3s ease;

  &:hover {
    color: var(--hud-cyan);
    opacity: 1;
    transform: translateY(-3px);
    /* Chromatic aberration: blue ghost shifted left, red ghost shifted right */
    filter: drop-shadow(-0.5rem 0 0.05rem var(--color-ghost-blue)) /* 左：青 */
      drop-shadow(0.5rem 0 0.05rem var(--color-ghost-red)) /* 右：赤 */
      drop-shadow(0 0 8px var(--hud-cyan));
  }
}

@media (hover: none) {
  .audio-toast {
    width: min(22rem, calc(100vw - 2rem));
    border-radius: 0.75rem;
  }

  .audio-toast-content {
    opacity: 1;
    transform: translateX(0);
  }
}
</style>
