<script setup lang="ts">
import { onMounted, onUnmounted, shallowRef, useTemplateRef, watch } from 'vue';

import { $accessGranted } from '@/stores/audio';

/** モーダルを開く URL ハッシュ。navigation.yaml の CONTACT と揃えること。 / URL hash that opens the modal. Keep in sync with CONTACT in navigation.yaml. */
const FRAGMENT = '#contact';

/** Turnstile のサイトキー（公開してよい値） / Turnstile site key (safe to expose) */
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;

/**
 * 選択肢。値は functions/api/contact.ts の CHOICES と揃えること。
 * Options. Keep the values in sync with CHOICES in functions/api/contact.ts.
 */
const options = {
  employment: [
    { value: 'full-time', label: 'Full-time employee / 正社員' },
    { value: 'contract', label: 'Contract, direct / 業務委託（直接契約）' },
    { value: 'contractor', label: 'Contractor via EOR or agency / EOR・エージェント経由' },
    { value: 'other', label: 'Other / その他' }
  ],
  remote: [
    { value: 'fully-remote', label: 'Fully remote / フルリモート' },
    { value: 'monthly-office', label: 'Office a few times a month / 月数回の出社' },
    { value: 'weekly-office', label: 'Office every week / 毎週出社' },
    { value: 'onsite', label: 'On-site at a client / 客先常駐' }
  ],
  business: [
    { value: 'product', label: 'Own product / 自社プロダクト' },
    { value: 'contract-dev', label: 'Contract development / 受託開発' },
    { value: 'staffing', label: 'Staffing, SES or dispatch / 人材派遣・SES' },
    { value: 'other', label: 'Other / その他' }
  ]
} as const;

type FieldName =
  | 'name'
  | 'email'
  | 'company'
  | 'companyUrl'
  | 'employment'
  | 'remote'
  | 'business'
  | 'message';

/** 入力が足りないときに出す文言。色ではなく文で伝える。 / Messages for missing input: said in words, not by color. */
const fieldErrors: Record<FieldName, string> = {
  name: 'Enter your name. / お名前を入力してください。',
  email: 'Enter a valid email address. / メールアドレスを正しく入力してください。',
  company: 'Enter your company. / 会社名を入力してください。',
  companyUrl: 'Enter a URL starting with https://. / https:// から始まる URL を入力してください。',
  employment: 'Choose an employment type. / 雇用形態を選んでください。',
  remote: 'Choose a work style. / 働き方を選んでください。',
  business: 'Choose a business type. / 事業の形を選んでください。',
  message: 'Write a message. / 本文を入力してください。'
};

type Status = 'idle' | 'sending' | 'sent' | 'error';

const isOpen = shallowRef(false);
const status = shallowRef<Status>('idle');
const errorText = shallowRef('');
const invalid = shallowRef<Partial<Record<FieldName, true>>>({});

const form = useTemplateRef<HTMLFormElement>('form');
const challenge = useTemplateRef<HTMLDivElement>('challenge');

// ---------------------------------------------------------------------------
// Turnstile
// ---------------------------------------------------------------------------

interface Turnstile {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let scriptPromise: Promise<Turnstile> | undefined;
let widgetId: string | undefined;
const token = shallowRef('');

/** スクリプトは開いたときに初めて読む。開かない人の通信は増やさない。 / Load the script only on first open; no extra traffic for those who never open it. */
const loadTurnstile = () =>
  (scriptPromise ??= new Promise<Turnstile>((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile'));
    script.onerror = () => reject(new Error('turnstile'));
    document.head.append(script);
  }));

const mountChallenge = async () => {
  if (widgetId || !challenge.value) return;
  try {
    const turnstile = await loadTurnstile();
    widgetId = turnstile.render(challenge.value, {
      sitekey: SITE_KEY,
      action: 'contact',
      theme: 'dark',
      callback: (value: string) => (token.value = value),
      'expired-callback': () => (token.value = ''),
      'error-callback': () => (token.value = '')
    });
  } catch (e) {
    console.warn('[ContactModal] Turnstile failed to load:', e);
    errorText.value =
      'The verification could not be loaded. Please try again later. / 確認用の部品を読み込めませんでした。時間をおいて試してください。';
    status.value = 'error';
  }
};

const resetChallenge = () => {
  token.value = '';
  if (widgetId) window.turnstile?.reset(widgetId);
};

// ---------------------------------------------------------------------------
// 開閉 / Open and close
// ---------------------------------------------------------------------------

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
  // カバーの裏からは開かせない。 / No opening from behind the cover.
  if ($accessGranted.get()) isOpen.value = location.hash === FRAGMENT;
  else reset();
};

onMounted(() => {
  reset();
  window.addEventListener('hashchange', handleHashChange);
});
onUnmounted(() => {
  window.removeEventListener('hashchange', handleHashChange);
  if (widgetId) window.turnstile?.remove(widgetId);
});

watch(isOpen, open => {
  if (!open) return;
  // 送信済みなら、開き直したときは新しいフォームにする。 / After a send, reopening starts a fresh form.
  if (status.value === 'sent') {
    form.value?.reset();
    status.value = 'idle';
    resetChallenge();
  }
  void mountChallenge();
});

// ---------------------------------------------------------------------------
// 送信 / Submit
// ---------------------------------------------------------------------------

/** Carbon の要素から値を読む。 / Read a value from a Carbon element. */
const read = (name: string): string => {
  const el = form.value?.querySelector<HTMLElement & { value?: string }>(`[name="${name}"]`);
  return (el?.value ?? '').trim();
};

const isChecked = (name: string): boolean =>
  form.value?.querySelector<HTMLElement & { checked?: boolean }>(`[name="${name}"]`)?.checked ===
  true;

const isUrl = (value: string) => {
  try {
    return ['https:', 'http:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

const submit = async () => {
  if (status.value === 'sending') return;

  const payload = {
    name: read('name'),
    email: read('email'),
    company: read('company'),
    companyUrl: read('companyUrl'),
    location: read('location'),
    employment: read('employment'),
    remote: read('remote'),
    business: read('business'),
    writtenFirst: isChecked('writtenFirst'),
    message: read('message'),
    website: read('website'),
    token: token.value
  };

  const missing: Partial<Record<FieldName, true>> = {};
  if (!payload.name) missing.name = true;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) missing.email = true;
  if (!payload.company) missing.company = true;
  if (payload.companyUrl && !isUrl(payload.companyUrl)) missing.companyUrl = true;
  if (!payload.employment) missing.employment = true;
  if (!payload.remote) missing.remote = true;
  if (!payload.business) missing.business = true;
  if (!payload.message) missing.message = true;
  invalid.value = missing;

  if (Object.keys(missing).length > 0) {
    errorText.value = 'Some fields need attention. / 入力が足りない項目があります。';
    status.value = 'error';
    return;
  }
  if (!payload.token) {
    errorText.value =
      'Please complete the verification above the Send button. / 送信ボタンの上の確認を済ませてください。';
    status.value = 'error';
    return;
  }

  status.value = 'sending';
  errorText.value = '';
  try {
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; fields?: FieldName[] };
    if (res.ok && data.ok) {
      status.value = 'sent';
      return;
    }
    if (data.fields) invalid.value = Object.fromEntries(data.fields.map(f => [f, true]));
    errorText.value =
      res.status === 403
        ? 'The verification failed. Please try again. / 確認に失敗しました。もう一度お試しください。'
        : 'Sending failed. Please try again later. / 送信できませんでした。時間をおいて試してください。';
    status.value = 'error';
  } catch {
    errorText.value =
      'Sending failed. Please check your connection. / 送信できませんでした。接続を確認してください。';
    status.value = 'error';
  } finally {
    // トークンは一度しか使えない。 / A token is single-use.
    if (status.value !== 'sent') resetChallenge();
  }
};
</script>

<template>
  <!-- false を渡すと、要素の定義前は open="false" 属性になって開いてしまう。だから undefined。 -->
  <!-- Before the element is defined, false would become an open="false" attribute and open it. Hence undefined. -->
  <cds-modal
    prevent-close-on-click-outside=""
    size="md"
    :open="isOpen || undefined"
    aria-label="Contact"
    @cds-modal-closed="reset"
  >
    <cds-modal-header>
      <cds-modal-close-button close-button-label="Close" />
      <cds-modal-heading>Contact</cds-modal-heading>
    </cds-modal-header>
    <cds-modal-body>
      <!-- 結果の表示は Carbon の通知に任せ、こちらでは見た目を定義しない。 -->
      <!-- Leave result messages to Carbon's notification; no custom styling here. -->
      <cds-inline-notification
        v-if="status === 'sent'"
        title="Sent / 送信しました"
        kind="success"
        hide-close-button
        status-icon-description="Success / 送信完了"
        subtitle="I usually reply in writing within a few days. / 数日以内に文面でお返事します。"
      />

      <form v-else ref="form" class="contact" novalidate @submit.prevent="submit">
        <p class="contact__lead">
          I work fully remote, as an individual contributor, and prefer written communication. A few
          answers up front help me reply sooner.
          <br />
          フルリモート・IC・文面でのやり取りを前提にしています。先に以下を教えていただけると、早くお返事できます。
        </p>

        <cds-text-input
          name="name"
          label="Name / お名前"
          required=""
          autocomplete="name"
          :invalid="invalid.name || undefined"
          :invalid-text="fieldErrors.name"
        />
        <cds-text-input
          type="email"
          name="email"
          label="Email / メールアドレス"
          required=""
          autocomplete="email"
          :invalid="invalid.email || undefined"
          :invalid-text="fieldErrors.email"
        />
        <cds-text-input
          name="company"
          label="Company / 会社名"
          required=""
          autocomplete="organization"
          :invalid="invalid.company || undefined"
          :invalid-text="fieldErrors.company"
        />
        <cds-text-input
          type="url"
          name="companyUrl"
          label="Company website / 会社のサイト（任意）"
          :invalid="invalid.companyUrl || undefined"
          :invalid-text="fieldErrors.companyUrl"
        />
        <cds-text-input
          name="location"
          label="Headquarters location / 本社の所在地（任意）"
          helper-text="Country and city. / 国と都市"
        />

        <cds-radio-button-group
          name="employment"
          legend-text="Employment type / 雇用形態"
          orientation="vertical"
          :invalid="invalid.employment || undefined"
          :invalid-text="fieldErrors.employment"
        >
          <cds-radio-button
            v-for="o in options.employment"
            :key="o.value"
            :value="o.value"
            :label-text="o.label"
          />
        </cds-radio-button-group>

        <cds-radio-button-group
          name="remote"
          legend-text="Work style / 働き方"
          orientation="vertical"
          :invalid="invalid.remote || undefined"
          :invalid-text="fieldErrors.remote"
        >
          <cds-radio-button
            v-for="o in options.remote"
            :key="o.value"
            :value="o.value"
            :label-text="o.label"
          />
        </cds-radio-button-group>

        <cds-radio-button-group
          name="business"
          legend-text="Who owns the product I would work on? / 担当するのはどんな仕事ですか"
          orientation="vertical"
          :invalid="invalid.business || undefined"
          :invalid-text="fieldErrors.business"
        >
          <cds-radio-button
            v-for="o in options.business"
            :key="o.value"
            :value="o.value"
            :label-text="o.label"
          />
        </cds-radio-button-group>

        <cds-checkbox name="writtenFirst">
          The first conversations can happen in writing (email or chat). /
          最初のやり取りは文面（メールやチャット）で構いません。
        </cds-checkbox>

        <cds-textarea
          name="message"
          label="Message / 本文"
          rows="6"
          max-count="5000"
          enable-counter=""
          required=""
          :invalid="invalid.message || undefined"
          :invalid-text="fieldErrors.message"
        />

        <!-- 人間には見えない欄。機械はここも埋める。 / Hidden from humans; bots fill it in. -->
        <div class="contact__trap" aria-hidden="true">
          <label>
            Website
            <input type="text" name="website" tabindex="-1" autocomplete="off" />
          </label>
        </div>

        <div ref="challenge" class="contact__challenge" />

        <!-- 送信という操作の結果なので callout ではなく inline。role="alert" で読み上げさせる。 -->
        <!-- The result of an action (submit), so inline rather than callout; role="alert" gets it announced. -->
        <cds-inline-notification
          v-if="status === 'error'"
          :title="errorText"
          kind="error"
          hide-close-button
          status-icon-description="Error / エラー"
          role="alert"
        />
      </form>
    </cds-modal-body>
    <cds-modal-footer>
      <!-- 送信中は Carbon の作法どおり、送信ボタンを inline loading に置き換え、閉じるボタンを無効にする。 -->
      <!-- While sending, follow Carbon: swap the submit button for inline loading and disable Close. -->
      <cds-modal-footer-button
        kind="secondary"
        :disabled="status === 'sending' || undefined"
        data-modal-close=""
      >
        Close
      </cds-modal-footer-button>
      <!-- 既定の assertive は割り込みが強い。ガイドラインどおり polite にする。 -->
      <!-- The default assertive interrupts too much; use polite, as the guidelines do. -->
      <cds-inline-loading v-if="status === 'sending'" status="active" aria-live="polite">
        Sending… / 送信中…
      </cds-inline-loading>
      <cds-modal-footer-button v-else-if="status !== 'sent'" kind="primary" @click="submit">
        Send
      </cds-modal-footer-button>
    </cds-modal-footer>
  </cds-modal>
</template>

<style scoped lang="scss">
.contact {
  display: flex;
  flex-direction: column;
  gap: var(--cds-spacing-06);
  padding-block-end: var(--cds-spacing-05);
}

.contact__lead {
  color: var(--cds-text-secondary);
}

.contact__trap {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.contact__challenge {
  min-block-size: 65px;
}
</style>
