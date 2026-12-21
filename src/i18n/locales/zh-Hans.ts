import type { MessageSchema } from './en';

/** 中国語（簡体字）の文言 / Simplified Chinese messages */
const zhHans: MessageSchema = {
  contact: {
    title: '联系我',
    lead: '我以完全远程、独立贡献者（IC）的方式工作，并倾向于书面沟通。请先告诉我以下信息，这样我能更快回复您。',
    draftNotice:
      '在发送之前，您填写的内容仅保存在当前浏览器中（本地存储），不会保存到服务器。发送完成后，本地保存的内容会被删除。',
    language: '语言',
    optional: '{label}（选填）',
    fields: {
      name: '姓名',
      email: '电子邮箱',
      company: '公司名称',
      companyUrl: '公司网站',
      location: '总部所在地',
      employment: '雇佣形式',
      remote: '工作方式',
      business: '我将参与的是哪类业务？',
      writtenFirst: '初期沟通可以通过书面方式（邮件或聊天工具）进行。',
      message: '留言内容'
    },
    locationHelp: '国家和城市',
    options: {
      employment: {
        'full-time': '正式员工',
        contract: '外包合同（直接签约）',
        contractor: '通过 EOR 或中介签约',
        other: '其他'
      },
      remote: {
        'fully-remote': '完全远程',
        'monthly-office': '每月到岗几次',
        'weekly-office': '每周到岗',
        onsite: '客户现场驻场'
      },
      business: {
        product: '自有产品',
        'contract-dev': '受托开发',
        staffing: '人才派遣或驻场外包（SES）',
        other: '其他'
      }
    },
    invalid: {
      name: '请输入您的姓名。',
      email: '请输入有效的电子邮箱地址。',
      company: '请输入公司名称。',
      companyUrl: '请输入以 https:// 开头的网址。',
      employment: '请选择雇佣形式。',
      remote: '请选择工作方式。',
      business: '请选择业务类型。',
      message: '请输入留言内容。'
    },
    confirm: {
      title: '确认填写内容',
      lead: '内容尚未发送。请确认以下信息，无误后点击“发送”。',
      empty: '未填写',
      yes: '是',
      no: '否'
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
