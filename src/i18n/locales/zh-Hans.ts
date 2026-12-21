import type { MessageSchema } from './en';

/** 中国語（簡体字）の文言 / Simplified Chinese messages */
const zhHans: MessageSchema = {
  about: {
    title: '关于',
    notice: '本网站使用 {cds} 构建，并基本符合 {wcag}。',
    actions: {
      close: '关闭'
    }
  },
  contact: {
    title: '联系我',
    lead: '我以完全远程的方式工作，并倾向于书面沟通。',
    draftNotice:
      '在发送之前，您填写的内容仅保存在当前浏览器中（本地存储），不会保存到服务器。发送完成后，本地保存的内容会被删除。',
    language: '语言',
    optional: '{label}（选填）',
    fields: {
      name: '姓名',
      name_placeholder: '张三',
      email: '电子邮箱',
      url: 'URL',
      message: '留言内容',
      message_placeholder: '请说明需求、相关仓库或链接，以及期望的时间范围。'
    },
    invalid: {
      name: '请输入您的姓名。',
      email: '请输入有效的电子邮箱地址。',
      url: '请输入以 https:// 开头的网址。',
      message: '请输入留言内容。'
    },
    confirm: {
      title: '确认填写内容',
      lead: '内容尚未发送。以下是实际发送的邮件原文，确认无误后请点击“发送”。',
      subject: '主题',
      body: '正文',
      check: '我已确认以上内容无误。',
      checkHelp: '勾选后即可点击“发送”。'
    },
    ai: {
      label: 'AI 建议',
      empty: 'AI 建议功能尚未开放。',
      about: '关于 AI 建议',
      description: 'AI 会建议更清晰的表达方式。除非您选择使用建议，否则将发送原文。',
      use: '使用 AI 建议'
    },
    actions: {
      close: '关闭',
      review: '确认内容',
      back: '返回',
      send: '发送'
    },
    status: {
      sending: '正在发送…',
      sent: '已发送',
      sentDetail: '我通常会在几天内以书面形式回复。',
      successIcon: '发送成功',
      infoIcon: '提示',
      errorIcon: '错误'
    },
    errors: {
      fields: '部分内容需要修改。',
      rejected: '部分内容需要修改。请返回更正。',
      challengeLoad: '无法加载验证组件。请稍后再试。',
      challengeMissing: '请先完成发送按钮上方的验证。',
      challengeFailed: '验证失败。请重试。',
      server: '发送失败。请稍后再试。',
      network: '发送失败。请检查网络连接。'
    }
  }
};

export default zhHans;
