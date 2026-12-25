import request from '@/utils/http'

/** 按官方导航配置兼容布尔值、数字及字符串开关。 */
function parseNavFlag(value: unknown, fallback: boolean): boolean {
  const flag = String(value).trim().toLowerCase()
  if (flag === 'true' || flag === '1') return true
  if (flag === 'false' || flag === '0') return false
  return fallback
}

/** 读取模型广场访问策略，未配置或配置无效时沿用官方公开访问默认值。 */
export function getModelSquareAccess(raw?: string) {
  let pricing
  try {
    pricing = JSON.parse(raw || '{}')?.pricing
  } catch {
    pricing = undefined
  }
  return {
    enabled: parseNavFlag(pricing?.enabled ?? pricing, true),
    requireAuth: parseNavFlag(pricing?.requireAuth, false)
  }
}

export interface PricingVendor {
  id: number
  name: string
  icon?: string
  description?: string
}

export interface PricingEndpoint {
  path?: string
  method?: string
}

export interface PricingModel {
  model_name: string
  description?: string
  icon?: string
  tags?: string
  vendor_id?: number
  vendor_name?: string
  vendor_icon?: string
  vendor_description?: string
  quota_type: number
  model_ratio: number
  model_price?: number
  completion_ratio: number
  cache_ratio?: number | null
  create_cache_ratio?: number | null
  image_ratio?: number | null
  audio_ratio?: number | null
  audio_completion_ratio?: number | null
  enable_groups: string[]
  supported_endpoint_types?: string[]
  billing_mode?: string
  billing_expr?: string
  billing_plugin_variants?: Array<{ billing_mode?: string; billing_expr?: string }>
  billing_usage_schema?: Record<string, unknown>
  group_ratio?: Record<string, number>
}

export interface PricingResponse {
  success: boolean
  message?: string
  data: PricingModel[]
  vendors: PricingVendor[]
  group_ratio: Record<string, number>
  usable_group: Record<string, string>
  supported_endpoint: Record<string, PricingEndpoint>
  auto_groups: string[]
  pricing_version?: string
}

/**
 * 获取当前用户可见的模型广场数据
 * @returns 模型、供应商、分组倍率与端点配置
 */
export function fetchModelSquare(): Promise<PricingResponse> {
  return request.get<PricingResponse>({
    url: '/api/pricing',
    returnFullResponseData: true
  })
}
