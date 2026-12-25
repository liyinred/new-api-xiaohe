import request from '@/utils/http'
import { quotaToUsd, usdToQuota } from '@/utils/quota'
import { isVisible, type Panel, type Values } from './sections'

export const endpoint = '/api/option/'

/** 仅认可与服务端当前条款版本一致的合规记录。 */
export function complianceConfirmed(source: Values) {
  return (
    source['payment_setting.compliance_confirmed'] === 'true' &&
    source['payment_setting.compliance_terms_version'] === 'v1'
  )
}

/** 读取系统选项，将后端布尔值、数字统一保留为字符串。 */
export async function readOptions(): Promise<Values> {
  const items = await request.get<{ key: string; value: string }[]>({ url: endpoint })
  return Object.fromEntries(items.map(({ key, value }) => [key, String(value ?? '')]))
}

/** 从服务器快照还原当前表单，不将任何密钥回填至输入框。 */
export function createDraft(panel: Panel, source: Values) {
  const draft: Values = {}
  for (const [key, , kind] of panel.fields) {
    let value = source[key] ?? ''
    if (kind === 'secret') value = ''
    if (kind === 'switch') value = String(value === 'true')
    if (kind === 'usd') value = String(quotaToUsd(Number(value), Number(source.QuotaPerUnit)))
    if (kind === 'map' || kind === 'list') {
      try {
        value = JSON.stringify(JSON.parse(value || 'null') ?? (kind === 'list' ? [] : {}), null, 2)
      } catch {
        /* 保留异常原文供管理员修正。 */
      }
    }
    draft[key] = value
  }
  if (panel.id === 'mail') {
    draft.EmailProvider ||= 'smtp'
    draft.security =
      source.SMTPSSLEnabled === 'true'
        ? 'SSL/TLS'
        : source.SMTPStartTLSEnabled === 'true'
          ? 'STARTTLS'
          : '无加密'
    const sender = draft.ResendFrom.match(/^(.*?)\s*<([^<>]+)>$/)
    if (sender) {
      draft.sender = sender[1].replace(/^"|"$/g, '').replace(/\\(["\\])/g, '$1')
      draft.ResendFrom = sender[2]
    }
  }
  return draft
}

/** 使用独立请求发现 OIDC 端点，避免向外部服务发送系统凭据。 */
export async function discover(draft: Values) {
  const url = new URL(draft['oidc.well_known'])
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('请填写 HTTP 或 HTTPS 地址')
  const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (!response.ok) throw new Error('自动发现请求失败')
  const data = await response.json()
  if (!data.authorization_endpoint || !data.token_endpoint || !data.userinfo_endpoint)
    throw new Error('自动发现文档缺少端点')
  draft['oidc.authorization_endpoint'] = data.authorization_endpoint
  draft['oidc.token_endpoint'] = data.token_endpoint
  draft['oidc.user_info_endpoint'] = data.userinfo_endpoint
}

/** 校验当前面板的依赖和字段格式，将编辑值转换为后端选项。 */
export function changesFor(panel: Panel, draft: Values, source: Values) {
  const initial = createDraft(panel, source)
  const updates: Values = {}
  for (const [key, label, kind] of panel.fields) {
    if (
      !isVisible(key, draft) ||
      draft[key] === initial[key] ||
      ['sender', 'security', 'ResendFrom'].includes(key)
    )
      continue
    let value = draft[key]?.trim() ?? ''
    if (kind === 'secret' && !value) continue
    if (kind === 'number' || kind === 'integer' || kind === 'usd') {
      const n = Number(value)
      if (!value || !Number.isFinite(n) || n < 0 || (kind === 'integer' && !Number.isInteger(n)))
        throw new Error(label + ' 数值无效')
      if (
        [
          'QuotaPerUnit',
          'USDExchangeRate',
          'general_setting.custom_currency_exchange_rate',
          'quota_setting.pre_consume_multiplier',
          'MaxTokenAutoGroups'
        ].includes(key) &&
        n <= 0
      )
        throw new Error(label + ' 必须大于零')
      if (key === 'SMTPPort' && (n < 1 || n > 65535)) throw new Error('端口范围为 1 至 65535')
      value = String(kind === 'usd' ? usdToQuota(n, Number(source.QuotaPerUnit)) : n)
    }
    if (kind === 'list' || kind === 'map') {
      try {
        const parsed = JSON.parse(value)
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) !== (kind === 'list'))
          throw new SyntaxError()
        if (
          key === 'payment_setting.amount_options' &&
          parsed.some(
            (amount: unknown) =>
              typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0
          )
        )
          throw new Error('充值金额必须为正整数')
        if (
          key === 'payment_setting.amount_discount' &&
          Object.entries(parsed).some(
            ([amount, rate]) =>
              !/^[1-9]\d*$/.test(amount) || typeof rate !== 'number' || rate <= 0 || rate > 1
          )
        )
          throw new Error('折扣金额必须为正整数，折扣系数应大于 0 且不超过 1')
        value = JSON.stringify(parsed)
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error
        throw new Error(label + ' 需要有效的 JSON ' + (kind === 'list' ? '数组' : '对象'))
      }
    }
    if (key === 'CustomCallbackAddress' && value && !/^https?:\/\/[^/?#@\s]+\/?$/i.test(value))
      throw new Error('回调地址只能包含协议和域名，不能包含路径')
    updates[key] = value
  }
  if (
    panel.id === 'basic' &&
    draft.EmailDomainRestrictionEnabled === 'true' &&
    !draft.EmailDomainWhitelist.trim()
  )
    throw new Error('请填写允许注册的邮箱域名')
  if (
    panel.id === 'checkin' &&
    Number(draft['checkin_setting.min_quota']) > Number(draft['checkin_setting.max_quota'])
  )
    throw new Error('最低奖励不能超过最高奖励')
  if (panel.id === 'mail') {
    if (draft.EmailProvider === 'resend') {
      if (!draft.ResendApiKey.trim() && source.ResendKeyConfigured !== 'true')
        throw new Error('请先填写 Resend API Key')
      if (!/^[^\s@<>]+@[^\s@<>]+$/.test(draft.ResendFrom) || /[<>\r\n]/.test(draft.sender))
        throw new Error('请检查发件人名称和邮箱')
      if (draft.sender !== initial.sender || draft.ResendFrom !== initial.ResendFrom)
        updates.ResendFrom = draft.sender.trim()
          ? JSON.stringify(draft.sender.trim()) + ' <' + draft.ResendFrom + '>'
          : draft.ResendFrom
    } else if (draft.security !== initial.security) {
      updates.SMTPSSLEnabled = String(draft.security === 'SSL/TLS')
      updates.SMTPStartTLSEnabled = String(draft.security === 'STARTTLS')
    }
  }
  return Object.entries(updates).sort(([a, x], [b, y]) => priority(a, x) - priority(b, y))
}

/** 先关闭旧开关，再写依赖字段，最后启用服务或切换提供方。 */
function priority(key: string, value: string) {
  if (key === 'general_setting.quota_display_type') return 3
  if (key === 'EmailProvider' || key === 'payment_setting.epay_sign_type') return 2
  if (value === 'false') return -1
  return value === 'true' ? 1 : 0
}

/** 按后端逐项写入契约更新本地快照，失败后可从未完成项重试。 */
export async function writeOptions(entries: string[][], source: Values) {
  for (const [key, value] of entries) {
    await request.put({ url: endpoint, params: { key, value } })
    if (key === 'ResendApiKey') source.ResendKeyConfigured = 'true'
    if (!/(secret|token|key)$/i.test(key) || key.endsWith('public_key')) source[key] = value
  }
}
