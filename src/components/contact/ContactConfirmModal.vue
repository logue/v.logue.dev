<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue';

import { useTurnstile } from '@/composables/useTurnstile';
import { locale, t, type Locale } from '@/i18n';
import { buildContactMail, type ContactValues, type ValidatedField } from '@/services/contact';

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

/**
 * 内容を確かめたか。「確認する」と「送信」は同じ位置に出るので、連打でそのまま送られないよう、チェックするまで送信を無効にする。
 * Whether the visitor has checked the email. "Review" and "Send" share the same spot,
 * so Send stays disabled until this is ticked, or repeated clicks would send right away.
 */
const confirmed = shallowRef(false);

const handleConfirm = (event: Event) => {
  confirmed.value = (event as CustomEvent<{ checked: boolean }>).detail.checked;
};

const challenge = useTemplateRef<HTMLDivElement>('challenge');
const turnstile = useTurnstile(challenge, 'contact');

const fail = (key: ErrorKey) => {
  errorKey.value = key;
  status.value = 'error';
};

/** 実際に送られるメール。サーバーも同じ関数で組み立てる。 / The email as sent; the server builds it with the same function. */
const mail = computed(() => (values ? buildContactMail(values) : { subject: '', text: '' }));

/**
 * AI が提案する本文。生成はまだ実装していないので、いつも空。
 * TODO: 実装するときは、useSuggestion が true なら提案のほうを送る。
 * The body suggested by AI. Generation is not implemented yet, so it is always empty.
 * TODO: once implemented, send the suggestion instead when useSuggestion is true.
 */
const suggestion = shallowRef('');
const useSuggestion = shallowRef(false);

const handleUseSuggestion = (event: Event) => {
  useSuggestion.value = (event as CustomEvent<{ checked: boolean }>).detail.checked;
};

watch(
  () => open,
  async isOpen => {
    if (!isOpen) return;
    status.value = 'idle';
    // 開くたびに確かめ直してもらう。 / Ask again every time it opens.
    confirmed.value = false;
    try {
      await turnstile.mount(CHALLENGE_LANGUAGES[locale.value]);
    } catch (e) {
      console.warn('[ContactConfirmModal] Turnstile failed to load:', e);
      fail('challengeLoad');
    }
  }
);

const send = async () => {
  if (!values || !confirmed.value || status.value === 'sending') return;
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

        <cds-text-input readonly="" :label="t('contact.confirm.subject')" :value="mail.subject" />
        <cds-textarea readonly="" rows="10" :label="t('contact.confirm.body')" :value="mail.text" />

        <cds-textarea
          readonly=""
          rows="6"
          :label="t('contact.ai.label')"
          :placeholder="t('contact.ai.empty')"
          :value="suggestion"
        >
          <!-- eslint-disable vue/no-deprecated-slot-attribute -- These are Web Components slots, not Vue slots. -->
          <cds-ai-label
            slot="ai-label"
            alignment="left-start"
            :button-label="t('contact.ai.about')"
          >
            <p slot="body-text">{{ t('contact.ai.description') }}</p>
          </cds-ai-label>
          <!-- eslint-enable vue/no-deprecated-slot-attribute -->
        </cds-textarea>
        <!-- 提案がないうちは選べない。 / Not selectable until there is a suggestion. -->
        <cds-checkbox
          :checked="useSuggestion || undefined"
          :disabled="!suggestion || undefined"
          @cds-checkbox-changed="handleUseSuggestion"
        >
          {{ t('contact.ai.use') }}
        </cds-checkbox>

        <div ref="challenge" class="confirm__challenge" />

        <!-- 無効なボタンは読み上げられないので、条件は補助テキストで伝える。 -->
        <!-- Screen readers skip disabled buttons, so the helper text states the condition. -->
        <cds-checkbox
          data-field="confirmed"
          :checked="confirmed || undefined"
          :disabled="status === 'sending' || undefined"
          :helper-text="t('contact.confirm.checkHelp')"
          @cds-checkbox-changed="handleConfirm"
        >
          {{ t('contact.confirm.check') }}
        </cds-checkbox>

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
      <cds-modal-footer-button
        v-else-if="status !== 'sent'"
        kind="primary"
        :disabled="!confirmed || undefined"
        @click="send"
      >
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

.confirm__challenge {
  min-block-size: 65px;
}
</style>
