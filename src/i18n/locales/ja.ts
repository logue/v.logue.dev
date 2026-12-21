import type { MessageSchema } from './en';

/** 日本語の文言 / Japanese messages */
const ja: MessageSchema = {
  about: {
    title: 'About',
    notice: 'このサイトは、{cds}で構築されており、概ね{wcag}に準拠しています。',
    actions: {
      close: '閉じる'
    }
  },
  contact: {
    title: 'お問い合わせ',
    lead: 'フルリモート・文面でのやり取りを前提にしています。',
    draftNotice:
      '入力内容は、送信するまでお使いのブラウザー内（ローカルストレージ）にのみ保存され、サーバーには保存されません。送信が完了すると、保存した内容は削除されます。',
    language: '言語',
    optional: '{label}（任意）',
    fields: {
      name: 'お名前',
      name_placeholder: '山田　太郎',
      email: 'メールアドレス',
      url: 'URL',
      message: '本文',
      message_placeholder: 'ご用件・対象リポジトリやURL・ご希望の時期などをお書きください。'
    },
    invalid: {
      name: 'お名前を入力してください。',
      email: 'メールアドレスを正しく入力してください。',
      url: 'https:// から始まる URL を入力してください。',
      message: '本文を入力してください。'
    },
    confirm: {
      title: '入力内容の確認',
      lead: 'まだ送信されていません。以下が実際に送られるメールの原文です。よろしければ「送信」を押してください。',
      subject: '題名',
      body: '本文',
      check: '上記の内容で間違いありません。',
      checkHelp: 'チェックすると「送信」を押せるようになります。'
    },
    ai: {
      label: 'AI による提案',
      empty: 'AI による提案は準備中です。',
      about: 'AI による提案について',
      description:
        'より伝わりやすい文面を AI が提案します。使用を選ばない限り、元の文面が送信されます。',
      use: 'AI の提案を使用する'
    },
    actions: {
      close: '閉じる',
      review: '確認する',
      back: '戻る',
      send: '送信'
    },
    status: {
      sending: '送信中…',
      sent: '送信しました',
      sentDetail: '数日以内に文面でお返事します。',
      successIcon: '送信完了',
      infoIcon: 'お知らせ',
      errorIcon: 'エラー'
    },
    errors: {
      fields: '入力内容を確認してほしい項目があります。',
      rejected: '入力内容を確認してほしい項目があります。戻って修正してください。',
      challengeLoad: '確認用の部品を読み込めませんでした。時間をおいて試してください。',
      challengeMissing: '送信ボタンの上の確認を済ませてください。',
      challengeFailed: '確認に失敗しました。もう一度お試しください。',
      server: '送信できませんでした。時間をおいて試してください。',
      network: '送信できませんでした。接続を確認してください。'
    }
  }
};

export default ja;
