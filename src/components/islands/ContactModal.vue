<script setup lang="ts">
import { onMounted, onUnmounted, shallowRef } from 'vue';

import ContactConfirmModal from '@/components/contact/ContactConfirmModal.vue';
import ContactFormModal from '@/components/contact/ContactFormModal.vue';
import { restoreLocale } from '@/i18n';
import { clearDraft } from '@/services/contactDraft';
import { $accessGranted } from '@/stores/audio';

import type { ContactValues, InvalidFields, ValidatedField } from '@/services/contact';

/** モーダルを開く URL ハッシュ。navigation.yaml の CONTACT と揃えること。 / URL hash that opens the modal. Keep in sync with CONTACT in navigation.yaml. */
const FRAGMENT = '#contact';

/**
 * 今どの画面か。入力と確認は重ねずに入れ替える。重ねると Esc で両方閉じてしまう。
 * The current step. The two modals swap instead of stacking; stacked, Esc would close both.
 */
const step = shallowRef<'closed' | 'form' | 'confirm'>('closed');
const values = shallowRef<ContactValues>();
const invalid = shallowRef<InvalidFields>({});
/** 増やすとフォームが空になる。 / Incrementing this empties the form. */
const revision = shallowRef(0);

/**
 * ハッシュを消して閉じる。残すと、同じリンクをもう一度押しても hashchange が起きない。
 * Drop the hash and close; if it stays, pressing the same link again fires no hashchange.
 */
const close = () => {
  if (location.hash === FRAGMENT) {
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  step.value = 'closed';
};

const handleHashChange = () => {
  // カバーの裏からは開かせない。 / No opening from behind the cover.
  if ($accessGranted.get() && location.hash === FRAGMENT) step.value = 'form';
  else close();
};

onMounted(() => {
  restoreLocale();
  close();
  window.addEventListener('hashchange', handleHashChange);
});
onUnmounted(() => window.removeEventListener('hashchange', handleHashChange));

const handleReview = (reviewed: ContactValues) => {
  values.value = reviewed;
  step.value = 'confirm';
};

/** 送信できたら、保存しておいた内容もフォームも空にする。 / Once sent, empty both the saved draft and the form. */
const handleSent = () => {
  clearDraft();
  revision.value++;
};

const handleRejected = (fields: ValidatedField[]) => {
  invalid.value = Object.fromEntries(fields.map(field => [field, true]));
};
</script>

<template>
  <!-- Esc は document で拾われる。入力側を先に置かないと、確認を閉じた同じ Esc で入力まで閉じうる。 -->
  <!-- Esc is caught on document. Keep the form first, or the Esc that closes the confirmation may close it too. -->
  <ContactFormModal
    v-model:invalid="invalid"
    :open="step === 'form'"
    :revision="revision"
    @review="handleReview"
    @close="step === 'form' && close()"
  />
  <ContactConfirmModal
    :open="step === 'confirm'"
    :values="values"
    @back="step = 'form'"
    @sent="handleSent"
    @rejected="handleRejected"
    @close="close"
  />
</template>
