import request from '@/utils/http'
import type { Page } from './admin'
export interface Vendor {
  id: number
  name: string
}
export interface Metadata {
  id: number
  model_name: string
  name_rule: number
  vendor_id: number
  description: string
  icon: string
  tags: string
  endpoints: string
  status: number
  sync_official: number
}
export interface Candidate {
  model_name: string
  record_version: string
  kind: string
  fields: { field: string; local: unknown; upstream: unknown }[]
}
export const models = '/api/models/'
export const vendors = '/api/vendors/'

/** 按服务器分页上限读取供应商，确保跨页分配时不会漏选。 */
export async function vendorChoices() {
  const records: Vendor[] = []
  for (let p = 1; ; p++) {
    const page = await request.get<Page<Vendor>>({ url: vendors, params: { p, page_size: 100 } })
    records.push(...page.items)
    if (!page.items.length || records.length >= page.total) return records
  }
}

/** 按预览时的版本和字段选择同步元数据。 */
export function syncMetadata(
  version: string,
  locale: string,
  selected: Candidate[],
  fields: Record<string, string[]>
) {
  const selections = selected.map((item) => ({
    model_name: item.model_name,
    record_version: item.record_version,
    create: item.kind === 'create',
    fields: fields[item.model_name]
  }))
  return request.post({
    url: models + 'sync_upstream',
    params: { source_version: version, locale, selections }
  })
}
