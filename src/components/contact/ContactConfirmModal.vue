<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue';

import { useTurnstile } from '@/composables/useTurnstile';
import { locale, t, type Locale } from '@/i18n';

import type { ContactValues, ValidatedField } from '@/services/contact';

const { open, values = undefined } = defineProps<{
  open: boolean;
  /** 確認して送る内容。まだ入力が済んでいなければ undefined。 / What to review and send; undefined until the form is filled in. */
  values?: ContactValues;
}>();

const emit = defineEmits<{
  /** 送らずに入力へ戻る / Return to the form without sending */
  back: [];
  /** 送信できた / The message was sent */
  sent: [];
  /** サーバーが受け付けなかった項目 / Fields the server refused */
  rejected: [fields: ValidatedField[]];
  /** 送信後に閉じた / Closed after sending */
  close: [];
}>();

type Status = 'idle' | 'sending' | 'sent' | 'error';
type ErrorKey =
  | 'rejected'
  | 'challengeLoad'
  | 'challengeMissing'
  | 'challengeFailed'
  | 'server'
  | 'network';

/** Turnstile の言語コード / Turnstile language codes */
const CHALLENGE_LANGUAGES: Record<Locale, string> = { en: 'en', ja: 'ja', 'zh-Hans': 'zh-cn' };

const status = shallowRef<Status>('idle');
const errorKey = shallowRef<ErrorKey>('server');

const challenge = useTemplateRef<HTMLDivElement>('challenge');
const turnstile = useTurnstile(challenge, 'contact');

const fail = (key: ErrorKey) => {
  errorKey.value = key;
  status.value = 'error';
};

/** 選択肢の値を表示名にする。 / Turn an option value into its label. */
const optionLabel = (group: 'employment' | 'remote' | 'business', value: string) =>
  t(`contact.options.${group}.${value}`);

const rows = computed(() => {
  if (!values) return [];
  const v = values;
  return [
    { key: 'name', value: v.name },
    { key: 'email', value: v.email },
    { key: 'company', value: v.company },
    { key: 'companyUrl', value: v.companyUrl },
    { key: 'location', value: v.location },
    { key: 'employment', value: optionLabel('employment', v.employment) },
    { key: 'remote', value: optionLabel('remote', v.remote) },
    { key: 'business', value: optionLabel('business', v.business) },
    { key: 'writtenFirst', value: t(`contact.confirm.${v.writtenFirst ? 'yes' : 'no'}`) },
    { key: 'message', value: v.message }
  ].map(({ key, value }) => ({
    key,
    label: t(`contact.fields.${key}`),
    value: value || t('contact.confirm.empty')
  }));
});

watch(
  () => open,
  async isOpen => {
    if (!isOpen) return;
    status.value = 'idle';
    try {
      await turnstile.mount(CHALLENGE_LANGUAGES[locale.value]);
    } catch (e) {
      console.warn('[ContactConfirmModal] Turnstile failed to load:', e);
      fail('challengeLoad');
    }
  }
);

const send = async () => {
  if (!values || status.value === 'sending') return;
  if (!turnstile.token.value) return fail('challengeMissing');

  status.value = 'sending';
  try {
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...values, token: turnstile.token.value })
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      fields?: ValidatedField[];
    };
    if (res.ok && data.ok) {
      status.value = 'sent';
      emit('sent');
    } else if (data.fields) {
      emit('rejected', data.fields);
      fail('rejected');
    } else {
      fail(res.status === 403 ? 'challengeFailed' : 'server');
    }
  } catch {
    fail('network');
  } finally {
    turnstile.reset();
  }
};

/** 送信中は、Esc や閉じるボタンでも閉じさせない。 / While sending, not even Esc or the close button may close it. */
const handleBeingClosed = (event: Event) => {
  if (status.value === 'sending') event.preventDefault();
};

const handleClosed = () => {
  if (status.value === 'sent') emit('close');
  else emit('back');
};
</script>

<template>
  <!-- open に undefined を渡す理由は ContactFormModal.vue を参照。 / See ContactFormModal.vue for why open gets undefined. -->
  <cds-modal
    prevent-close-on-click-outside=""
    size="md"
    :lang="locale"
    :open="open || undefined"
    :aria-label="t('contact.confirm.title')"
    @cds-modal-beingclosed="handleBeingClosed"
    @cds-modal-closed="handleClosed"
  >
    <cds-modal-header>
      <cds-modal-close-button
        :close-button-label="
          t(status === 'sent' ? 'contact.actions.close' : 'contact.actions.back')
        "
      />
      <cds-modal-heading>
        {{ t(status === 'sent' ? 'contact.title' : 'contact.confirm.title') }}
      </cds-modal-heading>
    </cds-modal-header>
    <cds-modal-body>
      <!-- 結果の表示は Carbon の通知に任せ、こちらでは見た目を定義しない。 -->
      <!-- Leave result messages to Carbon's notification; no custom styling here. -->
      <cds-inline-notification
        v-if="status === 'sent'"
        :title="t('contact.status.sent')"
        kind="success"
        hide-close-button
        :status-icon-description="t('contact.status.successIcon')"
        :subtitle="t('contact.status.sentDetail')"
      />

      <!-- Turnstile の置き場所が消えないよう、v-if ではなく v-show にする。 -->
      <!-- v-show rather than v-if, so Turnstile's container stays in the DOM. -->
      <div v-show="status !== 'sent'" class="confirm">
        <p class="confirm__lead">{{ t('contact.confirm.lead') }}</p>

        <dl class="confirm__list">
          <div v-for="row in rows" :key="row.key" class="confirm__row">
            <dt class="confirm__label">{{ row.label }}</dt>
            <dd class="confirm__value">{{ row.value }}</dd>
          </div>
        </dl>

        <div ref="challenge" class="confirm__challenge" />

        <cds-inline-notification
          v-if="status === 'error'"
          :title="t(`contact.errors.${errorKey}`)"
          kind="error"
          hide-close-button
          :status-icon-description="t('contact.status.errorIcon')"
          role="alert"
        />
      </div>
    </cds-modal-body>
    <cds-modal-footer>
      <!-- 送信中は Carbon の作法どおり、送信ボタンを inline loading に置き換え、戻るボタンを無効にする。 -->
      <!-- While sending, follow Carbon: swap the submit button for inline loading and disable Back. -->
      <cds-modal-footer-button
        kind="secondary"
        :disabled="status === 'sending' || undefined"
        data-modal-close=""
      >
        {{ t(status === 'sent' ? 'contact.actions.close' : 'contact.actions.back') }}
      </cds-modal-footer-button>
      <!-- 既定の assertive は割り込みが強い。ガイドラインどおり polite にする。 -->
      <!-- The default assertive interrupts too much; use polite, as the guidelines do. -->
      <cds-inline-loading v-if="status === 'sending'" status="active" aria-live="polite">
        {{ t('contact.status.sending') }}
      </cds-inline-loading>
      <cds-modal-footer-button v-else-if="status !== 'sent'" kind="primary" @click="send">
        {{ t('contact.actions.send') }}
      </cds-modal-footer-button>
    </cds-modal-footer>
  </cds-modal>
</template>

<style scoped lang="scss">
.confirm {
  display: flex;
  flex-direction: column;
  gap: var(--cds-spacing-06);
  padding-block-end: var(--cds-spacing-05);
}

.confirm__lead {
  color: var(--cds-text-secondary);
}

.confirm__list {
  border-block-start: 1px solid var(--cds-border-subtle-01);
}

.confirm__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  gap: var(--cds-spacing-02) var(--cds-spacing-05);
  padding-block: var(--cds-spacing-04);
  border-block-end: 1px solid var(--cds-border-subtle-01);

  @media (width < 42rem) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.confirm__label {
  color: var(--cds-text-secondary);
}

.confirm__value {
  // 本文の改行はそのまま見せ、長い URL は折り返す。
  // Keep line breaks in the message, and wrap long URLs.
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.confirm__challenge {
  min-block-size: 65px;
}
</style>
