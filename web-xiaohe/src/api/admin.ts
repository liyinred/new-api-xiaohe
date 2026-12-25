import request from '@/utils/http'
export { proofHeaders } from './admin-proof'

export type Resource = 'channel' | 'models' | 'user'
export type Filters = Record<string, string | number | boolean>
export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}
export type Grants = Record<string, Record<string, boolean>>

/** 将小禾分页与搜索条件转换为 New API 管理列表参数。 */
export async function fetchAdminList<T>(
  resource: Resource,
  filters: Filters
): Promise<Api.Common.PaginatedResponse<T>> {
  const { current, size, ...values } = filters
  const params = Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== '' && value != null)
  )
  const search = Object.keys(params).some(
    (key) => !['sort_by', 'sort_order', 'tag_mode', 'include_channel_models'].includes(key)
  )
  const data = await request.get<Page<T>>({
    url: '/api/' + resource + '/' + (search ? 'search' : ''),
    params: { ...params, p: current, page_size: size }
  })
  return {
    records: data.items ?? [],
    total: data.total,
    current: data.page || Number(current),
    size: data.page_size || Number(size)
  }
}

/** 读取全量可用分组，供管理员筛选及编辑使用。 */
export function fetchAdminGroups() {
  return request.get<string[]>({ url: '/api/group/' })
}
