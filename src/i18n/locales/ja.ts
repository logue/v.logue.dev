import type { MessageSchema } from './en';

/** 日本語の文言 / Japanese messages */
const ja: MessageSchema = {
  contact: {
    title: 'お問い合わせ',
    lead: 'フルリモート・IC（個人貢献者）・文面でのやり取りを前提にしています。先に以下を教えていただけると、早くお返事できます。',
    draftNotice:
      '入力内容は、送信するまでお使いのブラウザー内（ローカルストレージ）にのみ保存され、サーバーには保存されません。送信が完了すると、保存した内容は削除されます。',
    language: '言語',
    optional: '{label}（任意）',
    fields: {
      name: 'お名前',
      email: 'メールアドレス',
      company: '会社名',
      companyUrl: '会社のサイト',
      location: '本社の所在地',
      employment: '雇用形態',
      remote: '働き方',
      business: '担当するのはどんな仕事ですか',
      writtenFirst: '最初のやり取りは文面（メールやチャット）で構いません。',
      message: '本文'
    },
    locationHelp: '住所',
    options: {
      employment: {
        'full-time': '正社員',
        contract: '業務委託（直接契約）',
        contractor: 'EOR・エージェント経由',
        other: 'その他'
      },
      remote: {
        'fully-remote': 'フルリモート',
        'monthly-office': '月数回の出社',
        'weekly-office': '毎週出社',
        onsite: '客先常駐'
      },
      business: {
        product: '自社プロダクト',
        'contract-dev': '受託開発',
        staffing: '人材派遣・SES',
        other: 'その他'
      }
    },
    invalid: {
      name: 'お名前を入力してください。',
      email: 'メールアドレスを正しく入力してください。',
      company: '会社名を入力してください。',
      companyUrl: 'https:// から始まる URL を入力してください。',
      employment: '雇用形態を選んでください。',
      remote: '働き方を選んでください。',
      business: '事業の形を選んでください。',
      message: '本文を入力してください。'
    },
    confirm: {
      title: '入力内容の確認',
      lead: 'まだ送信されていません。以下の内容でよろしければ「送信」を押してください。',
      empty: '未入力',
      yes: 'はい',
      no: 'いいえ'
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
