/**
 * 英語の文言。ほかの言語はこの形（MessageSchema）に合わせるので、キーの漏れは型検査で分かる。
 * English messages. Other locales must match this shape (MessageSchema), so type checking catches missing keys.
 */
const en = {
  contact: {
    title: 'Contact',
    lead: 'I work fully remote, as an individual contributor, and prefer written communication. A few answers up front help me reply sooner.',
    draftNotice:
      'Until you send it, what you type is saved only in this browser (local storage). It is not stored on the server, and the saved copy is deleted once your message is sent.',
    language: 'Language',
    optional: '{label} (optional)',
    fields: {
      name: 'Name',
      email: 'Email',
      company: 'Company',
      companyUrl: 'Company website',
      location: 'Headquarters location',
      employment: 'Employment type',
      remote: 'Work style',
      business: 'Who owns the product I would work on?',
      writtenFirst: 'The first conversations can happen in writing (email or chat).',
      message: 'Message'
    },
    locationHelp: 'Country and city.',
    options: {
      employment: {
        'full-time': 'Full-time employee',
        contract: 'Contract, direct',
        contractor: 'Contractor via EOR or agency',
        other: 'Other'
      },
      remote: {
        'fully-remote': 'Fully remote',
        'monthly-office': 'Office a few times a month',
        'weekly-office': 'Office every week',
        onsite: 'On-site at a client'
      },
      business: {
        product: 'Own product',
        'contract-dev': 'Contract development',
        staffing: 'Staffing, SES or dispatch',
        other: 'Other'
      }
    },
    invalid: {
      name: 'Enter your name.',
      email: 'Enter a valid email address.',
      company: 'Enter your company.',
      companyUrl: 'Enter a URL starting with https://.',
      employment: 'Choose an employment type.',
      remote: 'Choose a work style.',
      business: 'Choose a business type.',
      message: 'Write a message.'
    },
    confirm: {
      title: 'Confirm your message',
      lead: 'Nothing has been sent yet. Check the details below, then press Send.',
      empty: 'Not provided',
      yes: 'Yes',
      no: 'No'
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
