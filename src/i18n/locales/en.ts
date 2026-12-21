/**
 * 英語の文言。ほかの言語はこの形（MessageSchema）に合わせるので、キーの漏れは型検査で分かる。
 * English messages. Other locales must match this shape (MessageSchema), so type checking catches missing keys.
 */
const en = {
  about: {
    title: 'About',
    notice: 'This site is built using the {cds} and is largely compliant with {wcag}.',
    actions: {
      close: 'Close'
    }
  },
  contact: {
    title: 'Contact',
    lead: 'I work fully remote and prefer written communication.',
    draftNotice:
      'Until you send it, what you type is saved only in this browser (local storage). It is not stored on the server, and the saved copy is deleted once your message is sent.',
    language: 'Language',
    optional: '{label} (optional)',
    fields: {
      name: 'Name',
      name_placeholder: 'Jane Doe',
      email: 'Email',
      url: 'URL',
      message: 'Message',
      message_placeholder: 'Share your context, repo or URL, and timeline.'
    },
    invalid: {
      name: 'Enter your name.',
      email: 'Enter a valid email address.',
      url: 'Enter a URL starting with https://.',
      message: 'Write a message.'
    },
    confirm: {
      title: 'Confirm your message',
      lead: 'This is the exact email that will be sent. Nothing has been sent yet; if it looks right, press Send.',
      subject: 'Subject',
      body: 'Body',
      check: 'I have checked the email above.',
      checkHelp: 'Tick this to enable the Send button.'
    },
    ai: {
      label: 'AI suggestion',
      empty: 'AI suggestions are not available yet.',
      about: 'About the AI suggestion',
      description:
        'AI suggests a clearer version of your message. Your original is sent unless you choose to use the suggestion.',
      use: 'Use the AI suggestion'
    },
    actions: {
      close: 'Close',
      review: 'Review',
      back: 'Back',
      send: 'Send'
    },
    status: {
      sending: 'Sending…',
      sent: 'Sent',
      sentDetail: 'I usually reply in writing within a few days.',
      successIcon: 'Success',
      infoIcon: 'Information',
      errorIcon: 'Error'
    },
    errors: {
      fields: 'Some fields need attention.',
      rejected: 'Some fields need attention. Go back and correct them.',
      challengeLoad: 'The verification could not be loaded. Please try again later.',
      challengeMissing: 'Please complete the verification above the Send button.',
      challengeFailed: 'The verification failed. Please try again.',
      server: 'Sending failed. Please try again later.',
      network: 'Sending failed. Please check your connection.'
    }
  }
};

export type MessageSchema = typeof en;

export default en;
