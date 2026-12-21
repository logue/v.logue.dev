<script setup lang="ts">
import { defineAsyncComponent, h, onMounted, onUnmounted, shallowRef, watch } from 'vue';

import { I18nT } from 'vue-i18n';

import { composer, locale, restoreLocale, t } from '@/i18n';
import { $accessGranted } from '@/stores/audio';

import '@carbon/web-components/es/components/icon-indicator/index.js';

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
  restoreLocale();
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
    :lang="locale"
    :aria-label="t('about.title')"
    @cds-modal-closed="reset"
  >
    <cds-modal-header>
      <cds-modal-close-button :close-button-label="t('about.actions.close')" />
      <cds-modal-heading>{{ t('about.title') }}</cds-modal-heading>
    </cds-modal-header>
    <cds-modal-body>
      <cds-callout-notification kind="info" :status-icon-description="t('contact.status.infoIcon')">
        <I18nT
          class="cds--actionable-notification__subtitle"
          :i18n="composer"
          keypath="about.notice"
          tag="div"
        >
          <template #cds>
            <cds-link
              href="https://www.carbondesignsystem.com/"
              inline
              target="_blank"
              rel="noopener noreferrer"
            >
              Carbon Design System
            </cds-link>
          </template>
          <template #wcag>
            <cds-link
              href="https://www.w3.org/TR/2018/REC-WCAG21-20180605/"
              inline
              target="_blank"
              rel="noopener noreferrer"
            >
              WCAG 2.1
            </cds-link>
          </template>
        </I18nT>
      </cds-callout-notification>
      <div class="editor-frame">
        <div class="editor-frame__bar">
          <cds-link id="file-name" class="editor-frame__name" href="/llms.txt" target="_blank">
            llms.txt
          </cds-link>
        </div>
        <MarkdownViewer v-if="isOpen && content" :content="content" />
      </div>
      <cds-icon-indicator
        kind="informative"
        label="Anima Ex Machina"
        size="20"
        align="right"
        icon-description="Icon"
      />
    </cds-modal-body>
  </cds-modal>
</template>

<style scoped lang="scss">
// CodeMirror の地は --cds-background を見る。入力欄と同じ暗い面を敷いて、文字を読みやすくする。
// The CodeMirror theme reads --cds-background; give it the same dark surface as the input fields.
cds-modal-body {
  --cds-background: var(--modal-field);
  padding: var(--cds-spacing-05);
  padding-bottom: var(--cds-spacing-07);
  // --cds-layer-01: transparent;
}

cds-modal-body > * {
  margin-bottom: var(--cds-spacing-03);
}

// cds-link は内部のテンプレートの改行が空白として残り、句読点の前が空く。flex にして前後の空白を落とす。
// Line breaks in cds-link's own template leave a gap before punctuation; flex drops the surrounding whitespace.
cds-callout-notification cds-link {
  display: inline-flex;
}

.editor-frame {
  border: 1px solid var(--cds-border-subtle-01);

  &:focus-within {
    outline: 2px solid var(--cds-focus);
    outline-offset: -2px;
  }

  &__bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--cds-spacing-05);
    min-height: var(--cds-spacing-08);
    padding-inline: var(--cds-spacing-05);
    border-bottom: 1px solid var(--cds-border-subtle-01);
    background-color: var(--cds-layer-02);
    font-size: var(--cds-label-01-font-size);
    letter-spacing: var(--cds-label-01-letter-spacing);
  }

  &__name {
    font-family: var(--cds-code-01-font-family, 'IBM Plex Mono', monospace);
    color: var(--cds-text-secondary);
  }

  &__badge {
    padding: var(--cds-spacing-01) var(--cds-spacing-03);
    border-radius: 1rem;
    background: var(--cds-layer-accent-01);
    font-family: var(--cds-code-01-font-family, 'IBM Plex Mono', monospace);
    color: var(--cds-text-primary);
    white-space: nowrap;
  }
}
</style>
