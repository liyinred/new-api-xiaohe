type Kind =
  | 'switch'
  | 'secret'
  | 'text'
  | 'memo'
  | 'number'
  | 'integer'
  | 'map'
  | 'list'
  | 'domains'
  | 'usd'
  | string[]
export type Field = [key: string, label: string, kind?: Kind]
export interface Panel {
  id: string
  title: string
  fields: Field[]
  callback?: string
  category?: string
}
export type Values = Record<string, string>
export const pages: Record<'billing' | 'auth' | 'email' | 'oauth', Panel[]> = {
  auth: [
    {
      id: 'basic',
      title: '注册与登录',
      fields: [
        ['PasswordLoginEnabled', '允许密码登录', 'switch'],
        ['RegisterEnabled', '开放注册', 'switch'],
        ['PasswordRegisterEnabled', '允许密码注册', 'switch'],
        ['EmailVerificationEnabled', '注册时验证邮箱', 'switch'],
        ['EmailDomainRestrictionEnabled', '限制注册邮箱域名', 'switch'],
        ['EmailAliasRestrictionEnabled', '限制邮箱别名', 'switch'],
        ['EmailDomainWhitelist', '邮箱域名白名单', 'domains']
      ]
    }
  ],
  email: [
    {
      id: 'mail',
      title: '邮件服务',
      fields: [
        ['EmailProvider', '邮件服务商', ['smtp', 'resend']],
        ['SMTPServer', 'SMTP 服务器'],
        ['SMTPPort', '端口', 'integer'],
        ['security', '连接安全', ['无加密', 'SSL/TLS', 'STARTTLS']],
        ['SMTPInsecureSkipVerify', '跳过 TLS 证书验证', 'switch'],
        ['SMTPForceAuthLogin', '强制 AUTH LOGIN', 'switch'],
        ['SMTPAccount', '登录账号'],
        ['SMTPFrom', '发件地址'],
        ['SMTPToken', '密码或授权码', 'secret'],
        ['ResendFrom', '发件邮箱'],
        ['sender', '发件人名称'],
        ['ResendApiKey', 'Resend API Key', 'secret']
      ]
    },
    {
      id: 'notifications',
      title: '余额通知',
      fields: [
        ['QuotaRemindEnabled', '启用余额不足提醒', 'switch'],
        ['QuotaRemindThreshold', '提醒阈值（美元）', 'usd']
      ]
    }
  ],
  oauth: [
    {
      id: 'github',
      title: 'GitHub',
      callback: 'github',
      fields: [
        ['GitHubOAuthEnabled', '启用 GitHub 登录', 'switch'],
        ['GitHubClientId', 'Client ID'],
        ['GitHubClientSecret', 'Client Secret', 'secret']
      ]
    },
    {
      id: 'discord',
      title: 'Discord',
      callback: 'discord',
      fields: [
        ['discord.enabled', '启用 Discord 登录', 'switch'],
        ['discord.client_id', 'Client ID'],
        ['discord.client_secret', 'Client Secret', 'secret']
      ]
    },
    {
      id: 'oidc',
      title: 'OIDC',
      callback: 'oidc',
      fields: [
        ['oidc.enabled', '启用 OIDC 登录', 'switch'],
        ['oidc.display_name', '显示名称'],
        ['oidc.client_id', 'Client ID'],
        ['oidc.client_secret', 'Client Secret', 'secret'],
        ['oidc.well_known', '自动发现地址（Well-Known URL）'],
        ['oidc.authorization_endpoint', '授权端点'],
        ['oidc.token_endpoint', '令牌端点'],
        ['oidc.user_info_endpoint', '用户信息端点']
      ]
    },
    {
      id: 'telegram',
      title: 'Telegram',
      callback: 'telegram',
      fields: [
        ['TelegramOAuthEnabled', '启用 Telegram 登录', 'switch'],
        ['telegram.client_id', 'Client ID'],
        ['telegram.client_secret', 'Client Secret', 'secret']
      ]
    },
    {
      id: 'linuxdo',
      title: 'Linux DO',
      callback: 'linuxdo',
      fields: [
        ['LinuxDOOAuthEnabled', '启用 Linux DO 登录', 'switch'],
        ['LinuxDOClientId', 'Client ID'],
        ['LinuxDOClientSecret', 'Client Secret', 'secret'],
        ['LinuxDOMinimumTrustLevel', '最低信任等级', ['0', '1', '2', '3', '4']]
      ]
    },
    {
      id: 'wechat',
      title: '微信',
      fields: [
        ['WeChatAuthEnabled', '启用微信登录', 'switch'],
        ['WeChatServerAddress', '微信服务地址'],
        ['WeChatServerToken', '服务令牌', 'secret'],
        ['WeChatAccountQRCodeImageURL', '公众号二维码地址']
      ]
    }
  ],
  billing: [
    {
      id: 'quota',
      title: '额度设置',
      fields: [
        ['QuotaForNewUser', '新用户初始额度', 'integer'],
        ['quota_setting.trust_quota_usd', '信任额度（美元）', 'number'],
        ['quota_setting.pre_consume_multiplier', '预扣费倍率', 'number'],
        ['QuotaForInviter', '邀请人奖励额度', 'integer'],
        ['QuotaForInvitee', '受邀人奖励额度', 'integer'],
        ['quota_setting.enable_free_model_pre_consume', '免费模型预扣费', 'switch'],
        ['TopUpLink', '充值链接']
      ]
    },
    {
      id: 'currency',
      title: '货币与显示',
      fields: [
        ['QuotaPerUnit', '每美元对应额度', 'number'],
        ['general_setting.quota_display_type', '显示单位', ['USD', 'CNY', 'CUSTOM', 'TOKENS']],
        ['USDExchangeRate', '美元兑人民币汇率', 'number'],
        ['general_setting.custom_currency_symbol', '自定义货币符号'],
        ['general_setting.custom_currency_exchange_rate', '自定义货币汇率', 'number'],
        ['DisplayInCurrencyEnabled', '以货币显示额度', 'switch'],
        ['DisplayTokenStatEnabled', '显示 Token 统计', 'switch']
      ]
    },
    {
      id: 'groups',
      title: '分组定价',
      fields: [
        ['GroupRatio', '分组倍率', 'map'],
        ['TopupGroupRatio', '充值倍率', 'map'],
        ['UserUsableGroups', '用户可用分组', 'map'],
        ['GroupGroupRatio', '分组间倍率', 'map'],
        ['group_ratio_setting.group_special_usable_group', '分组专属可用组', 'map'],
        ['AutoGroups', '自动分组顺序', 'list'],
        ['MaxTokenAutoGroups', '令牌自动分组上限', 'integer'],
        ['DefaultUseAutoGroup', '默认使用自动分组', 'switch']
      ]
    },
    {
      id: 'payment',
      category: '支付网关',
      title: '充值设置',
      fields: [
        ['Price', '充值单价', 'number'],
        ['MinTopUp', '最低充值金额', 'integer'],
        ['PayMethods', '支付方式', 'list'],
        ['payment_setting.amount_options', '充值金额选项', 'list'],
        ['payment_setting.amount_discount', '充值折扣', 'map']
      ]
    },
    {
      id: 'epay',
      category: '支付网关',
      title: '易支付',
      fields: [
        ['PayAddress', '支付网关地址'],
        ['CustomCallbackAddress', '自定义回调地址'],
        ['EpayId', '商户 ID'],
        ['payment_setting.epay_sign_type', '签名方式', ['MD5', 'RSA']],
        ['EpayKey', '商户密钥', 'secret'],
        ['payment_setting.epay_merchant_private_key', '商户私钥', 'secret'],
        ['payment_setting.epay_platform_public_key', '平台公钥', 'memo']
      ]
    },
    {
      id: 'stripe',
      category: '支付网关',
      title: 'Stripe',
      fields: [
        ['StripeApiSecret', 'API 密钥', 'secret'],
        ['StripeWebhookSecret', 'Webhook 密钥', 'secret'],
        ['StripePriceId', '价格 ID'],
        ['StripeUnitPrice', '单价', 'number'],
        ['StripeMinTopUp', '最低充值金额', 'integer'],
        ['StripePromotionCodesEnabled', '允许优惠码', 'switch']
      ]
    },
    {
      id: 'creem',
      category: '支付网关',
      title: 'Creem',
      fields: [
        ['CreemApiKey', 'API Key', 'secret'],
        ['CreemWebhookSecret', 'Webhook 密钥', 'secret'],
        ['CreemTestMode', '测试模式', 'switch'],
        ['CreemProducts', '商品', 'list']
      ]
    },
    {
      id: 'waffo',
      category: '支付网关',
      title: 'Waffo',
      fields: [
        ['WaffoEnabled', '启用 Waffo', 'switch'],
        ['WaffoMerchantId', '商户 ID'],
        ['WaffoSandbox', '沙盒模式', 'switch'],
        ['WaffoApiKey', 'API Key', 'secret'],
        ['WaffoPrivateKey', '私钥', 'secret'],
        ['WaffoPublicCert', '公钥证书', 'memo'],
        ['WaffoSandboxApiKey', '沙盒 API Key', 'secret'],
        ['WaffoSandboxPrivateKey', '沙盒私钥', 'secret'],
        ['WaffoSandboxPublicCert', '沙盒公钥证书', 'memo'],
        ['WaffoCurrency', '结算币种'],
        ['WaffoUnitPrice', '单价', 'number'],
        ['WaffoMinTopUp', '最低充值金额', 'integer'],
        ['WaffoNotifyUrl', '通知地址'],
        ['WaffoReturnUrl', '支付返回地址'],
        ['WaffoPayMethods', '支付方式', 'list']
      ]
    },
    {
      id: 'pancake',
      category: '支付网关',
      title: 'Waffo Pancake',
      fields: [
        ['WaffoPancakeMerchantID', '商户 ID'],
        ['WaffoPancakePrivateKey', '私钥', 'secret'],
        ['WaffoPancakeReturnURL', '返回地址'],
        ['WaffoPancakeStoreID', '店铺 ID'],
        ['WaffoPancakeProductID', '商品 ID']
      ]
    },
    {
      id: 'checkin',
      title: '签到奖励',
      fields: [
        ['checkin_setting.enabled', '开启每日签到', 'switch'],
        ['checkin_setting.min_quota', '最低奖励额度', 'integer'],
        ['checkin_setting.max_quota', '最高奖励额度', 'integer']
      ]
    }
  ]
}

/** 仅展示当前服务需要的字段，避免误提交其他服务的凭证。 */
export function isVisible(key: string, values: Values) {
  if (key.startsWith('SMTP') || key === 'security') return values.EmailProvider !== 'resend'
  if (key.startsWith('Resend') || key === 'sender') return values.EmailProvider === 'resend'
  if (key === 'QuotaRemindThreshold') return values.QuotaRemindEnabled === 'true'
  if (key.startsWith('general_setting.custom_'))
    return values['general_setting.quota_display_type'] === 'CUSTOM'
  if (key === 'EpayKey') return values['payment_setting.epay_sign_type'] !== 'RSA'
  if (key.startsWith('payment_setting.epay_') && !key.endsWith('sign_type'))
    return values['payment_setting.epay_sign_type'] === 'RSA'
  return true
}
