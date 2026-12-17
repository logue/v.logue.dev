<script setup lang="ts">
import { defineAsyncComponent, h, onMounted, onUnmounted, shallowRef, watch } from 'vue';

import { $accessGranted } from '@/stores/audio';

// CodeMirror は重いので、開かれるまで読み込まない。開かない人の帯域まで奪う趣味はない。
// CodeMirror is heavy, so don't load it until opened. No point taxing those who never look.
// lang-markdown も CodeMirror 本体を連れてくるので、まとめて遅延させる。
// lang-markdown drags the CodeMirror core in too, so defer both together.
const MarkdownViewer = defineAsyncComponent(async () => {
  const [{ default: CodeMirror }, { markdown }, { carbonVariables }] = await Promise.all([
    import('vue-codemirror6'),
    import('@codemirror/lang-markdown'),
    import('@c60/codemirror-theme')
  ]);
  const language = markdown();
  const extensions = [carbonVariables];
  return (props: { content: string }) =>
    h(CodeMirror, {
      basic: true,
      readonly: true,
      wrap: true,
      language,
      extensions,
      modelValue: props.content,
      // スロットの中だと、CodeMirror は Carbon 側の Shadow DOM にスタイルを入れてしまい本文に効かない。document に戻す。
      // Inside a slot, CodeMirror mounts its styles in Carbon's shadow DOM, missing the text. Point it back at document.
      onReady: ({ view }) => view.setRoot(document)
    });
});

/** モーダルを開く URL ハッシュ。navigation.yaml の ABOUT と揃えること。 / URL hash that opens the modal. Keep in sync with ABOUT in navigation.yaml. */
const FRAGMENT = '#about';

const isOpen = shallowRef(false);
const content = shallowRef('');

/**
 * ハッシュを消して閉じる。残すと、同じリンクをもう一度押しても hashchange が起きない。
 * Drop the hash and close; if it stays, pressing the same link again fires no hashchange.
 */
const reset = () => {
  if (location.hash === FRAGMENT) {
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  isOpen.value = false;
};

const handleHashChange = () => {
  // カバーの裏からは開かせない。順番は守ってもらう。
  // No opening from behind the cover. Wait your turn.
  if ($accessGranted.get()) isOpen.value = location.hash === FRAGMENT;
  else reset();
};

onMounted(() => {
  // 再読み込みなどで残ったハッシュは捨てる。初期状態は必ず閉じている。
  // Discard a hash left over from a reload. The initial state is always closed.
  reset();
  window.addEventListener('hashchange', handleHashChange);
});
onUnmounted(() => window.removeEventListener('hashchange', handleHashChange));

const loadContent = async () => {
  try {
    const response = await fetch('/llms.txt');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    content.value = await response.text();
  } catch (e) {
    console.warn('[AboutModal] Failed to load llms.txt:', e);
    content.value = '> SIGNAL_LOST';
  }
};

watch(isOpen, open => {
  if (open) void loadContent();
});
</script>

<template>
  <!-- false を渡すと、要素の定義前は open="false" 属性になって開いてしまう。だから undefined。 -->
  <!-- Before the element is defined, false would become an open="false" attribute and open it. Hence undefined. -->
  <cds-modal
    prevent-close-on-click-outside=""
    loading-description="Loading llms.txt."
    full-width=""
    size="md"
    :open="isOpen || undefined"
    aria-label="About"
    @cds-modal-closed="reset"
  >
    <cds-modal-header>
      <cds-modal-close-button close-button-label="Close" />
      <cds-modal-heading>About</cds-modal-heading>
    </cds-modal-header>
    <cds-modal-body>
      <MarkdownViewer v-if="isOpen && content" :content="content" />
    </cds-modal-body>
    <cds-modal-footer>
      <cds-modal-footer-button kind="secondary" data-modal-close="">Close</cds-modal-footer-button>
    </cds-modal-footer>
  </cds-modal>
</template>

<style scoped lang="scss">
cds-modal {
  // Cool Gray に Carbon の青を少し混ぜたブルーグレー / Blue-gray: Cool Gray with a touch of Carbon's blue
  --about-surface: color-mix(in srgb, var(--cds-layer-03) 50%, transparent);
  // 既定のボタンは無彩色のグレーで浮くので、こちらも寄せる。
  // The default button is a neutral gray that sticks out, so tint it as well.
  --cds-button-secondary: color-mix(in srgb, var(--cds-layer-03) 60%, transparent);
  --cds-button-secondary-hover: var(--cds-layer-03);
  --cds-button-secondary-active: var(--cds-layer-02);
}

// ダイアログ本体は Shadow DOM の中。クラス名では届かないので part で触る。
// The dialog lives in the shadow DOM, out of reach for class names; go through its part.
cds-modal::part(dialog) {
  background-color: color-mix(in srgb, var(--about-surface) 50%, transparent);
  backdrop-filter: blur(6px);
}

// CodeMirror の地を透過して、すりガラスを見せる。 / Let the frosted glass show through CodeMirror.
cds-modal-body {
  --cds-background: transparent;
  padding: var(--cds-spacing-05);
  padding-bottom: var(--cds-spacing-07);
  // --cds-layer-01: transparent;
}
</style>
