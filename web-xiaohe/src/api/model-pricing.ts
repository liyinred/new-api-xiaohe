import request from '@/utils/http'
const pricingUrl = '/api/option/model_pricing'
export type Pricing = Record<string, unknown>
interface PriceEntry {
  model_name: string
  version: string
  configured: Pricing
}
export interface PriceChange {
  model_name: string
  expected_version: string
  pricing: Pricing
}

/** 读取模型定价和版本快照，新增模型使用空配置版本。 */
export function readPricing() {
  return request.get<{ entries: PriceEntry[]; empty_version: string }>({ url: pricingUrl })
}

/** 按模型版本提交变更，避免覆盖其他管理员的修改。 */
export function updatePricing(changes: PriceChange[]) {
  return request.request({ method: 'PATCH', url: pricingUrl, data: { changes } })
}
