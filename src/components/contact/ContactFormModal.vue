<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue';

import ContactLocaleSelect from '@/components/contact/ContactLocaleSelect.vue';
import { locale, t } from '@/i18n';
import {
  CONTACT_LIMITS,
  normalizeContact,
  validateContact,
  type ContactValues,
  type InvalidFields
} from '@/services/contact';
import { loadDraft, saveDraft } from '@/services/contactDraft';

const { open, revision } = defineProps<{
  open: boolean;
  /** 変わると、フォームを空の状態から作り直す。 / Changing this rebuilds the form from scratch. */
  revision: number;
}>();

/** 直してほしい項目。サーバーに断られた分は親が入れる。 / Fields to fix; the parent fills in those the server refused. */
const invalid = defineModel<InvalidFields>('invalid', { required: true });

const emit = defineEmits<{
  review: [values: ContactValues];
  close: [];
}>();

const form = useTemplateRef<HTMLFormElement>('form');

const hasInvalid = computed(() => Object.keys(invalid.value).length > 0);

/**
 * Carbon の要素から値を読む。Vue は定義済みの要素の name を属性ではなくプロパティに入れるので、
 * 作り直したフォームは [name] では探せない。だから data-field を使う。
 * Read a value from a Carbon element. Vue sets name on defined elements as a property, not an attribute,
 * so [name] finds nothing in a rebuilt form. Hence data-field.
 */
const read = (name: keyof ContactValues): string => {
  const el = form.value?.querySelector<HTMLElement & { value?: string }>(`[data-field="${name}"]`);
  return el?.value ?? '';
};

const collect = (): ContactValues =>
  normalizeContact({
    name: read('name'),
    email: read('email'),
    url: read('url'),
    message: read('message'),
    website: read('website')
  });

/** 書きかけの内容を Carbon の要素に戻す。 / Put a saved draft back into the Carbon elements. */
const restoreDraft = () => {
  const draft = loadDraft();
  if (!draft) return;
  for (const [name, value] of Object.entries(draft)) {
    const el = form.value?.querySelector(`[data-field="${name}"]`);
    if (el) Object.assign(el, { value });
  }
};

// 最初に開いたときに一度だけ戻す。以後はフォーム自身が内容を持っている。
// Restore once, on the first open. After that the form itself holds the contents.
watch(() => open, restoreDraft, { once: true });

const review = () => {
  const values = collect();
  // invalid は親が描き直すまで古いままなので、検証結果のほうで判断する。
  // invalid stays stale until the parent re-renders, so decide from the result itself.
  const result = validateContact(values);
  invalid.value = result;
  if (Object.keys(result).length === 0) emit('review', values);
};
</script>

<template>
  <!-- false を渡すと、要素の定義前は open="false" 属性になって開いてしまう。だから undefined。 -->
  <!-- Before the element is defined, false would become an open="false" attribute and open it. Hence undefined. -->
  <cds-modal
    prevent-close-on-click-outside=""
    size="md"
    :lang="locale"
    :open="open || undefined"
    :aria-label="t('contact.title')"
    @cds-modal-closed="emit('close')"
  >
    <cds-modal-header>
      <cds-modal-close-button :close-button-label="t('contact.actions.close')" />
      <cds-modal-heading>{{ t('contact.title') }}</cds-modal-heading>
    </cds-modal-header>
    <cds-modal-body>
      <ContactLocaleSelect class="contact-locale" />

      <form
        :key="revision"
        ref="form"
        class="contact"
        novalidate
        @submit.prevent="review"
        @input="saveDraft(collect())"
      >
        <p class="contact__lead">{{ t('contact.lead') }}</p>
        <!-- 出しっぱなしの案内なので、既定で有効なフォーカス移動と Esc で閉じる動作は切る。 -->
        <!-- This notice stays put, so turn off the default focus grab and close-on-Esc. -->
        <cds-callout-notification
          class="contact__notice"
          :title="t('contact.draftNotice')"
          kind="info"
          :has-focus.prop.camel="false"
          :close-on-escape.prop.camel="false"
          :status-icon-description="t('contact.status.infoIcon')"
        />

        <cds-text-input
          :placeholder="t('contact.fields.name_placeholder')"
          name="name"
          :label="t('contact.fields.name')"
          required=""
          autocomplete="name"
          :invalid="invalid.name || undefined"
          :invalid-text="t('contact.invalid.name')"
          data-field="name"
        />
        <cds-text-input
          placeholder="mail@example.com"
          type="email"
          name="email"
          :label="t('contact.fields.email')"
          required=""
          autocomplete="email"
          :invalid="invalid.email || undefined"
          :invalid-text="t('contact.invalid.email')"
          data-field="email"
        />
        <cds-text-input
          placeholder="https://"
          type="url"
          name="url"
          :label="t('contact.optional', { label: t('contact.fields.url') })"
          autocomplete="url"
          :invalid="invalid.url || undefined"
          :invalid-text="t('contact.invalid.url')"
          data-field="url"
        />
        <cds-textarea
          :placeholder="t('contact.fields.message_placeholder')"
          name="message"
          :label="t('contact.fields.message')"
          rows="6"
          :max-count="CONTACT_LIMITS.message"
          enable-counter=""
          required=""
          :invalid="invalid.message || undefined"
          :invalid-text="t('contact.invalid.message')"
          data-field="message"
        />

        <!-- 人間には見えない欄。機械はここも埋める。 / Hidden from humans; bots fill it in. -->
        <div class="contact__trap" aria-hidden="true">
          <label>
            Website
            <input
              type="text"
              name="website"
              tabindex="-1"
              autocomplete="off"
              data-field="website"
            />
          </label>
        </div>

        <!-- 操作の結果なので callout ではなく inline。role="alert" で読み上げさせる。 -->
        <!-- The result of an action, so inline rather than callout; role="alert" gets it announced. -->
        <cds-inline-notification
          v-if="hasInvalid"
          :title="t('contact.errors.fields')"
          kind="error"
          hide-close-button
          :status-icon-description="t('contact.status.errorIcon')"
          role="alert"
        />
      </form>
    </cds-modal-body>
    <cds-modal-footer>
      <cds-modal-footer-button kind="secondary" data-modal-close="">
        {{ t('contact.actions.close') }}
      </cds-modal-footer-button>
      <cds-modal-footer-button kind="primary" @click="review">
        {{ t('contact.actions.review') }}
      </cds-modal-footer-button>
    </cds-modal-footer>
  </cds-modal>
</template>

<style scoped lang="scss">
.contact-locale {
  margin-block-end: var(--cds-spacing-05);
}

.contact {
  display: flex;
  flex-direction: column;
  gap: var(--cds-spacing-06);
  padding-block-end: var(--cds-spacing-05);
}

.contact__lead {
  color: var(--cds-text-secondary);
}

// Carbon は画面が狭いと幅を 18rem に抑える。入力欄と揃える。
// Carbon caps the width at 18rem on small screens; match the input fields instead.
.contact__notice {
  box-sizing: border-box;
  max-inline-size: 100%;
}

.contact__trap {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
</style>
