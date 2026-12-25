import request from '@/utils/http'
import { proofHeaders, type Grants } from './admin'
export interface ManagedUser {
  id: number
  username: string
  display_name: string
  password?: string
  role: number
  group: string
  remark?: string
  admin_permissions?: Grants
}
export interface Catalog {
  resources: {
    resource: string
    label_key: string
    actions: { action: string; label_key: string }[]
  }[]
  roles: { key: string; grants: Grants }[]
}
export type UserAction =
  | 'enable'
  | 'disable'
  | 'promote'
  | 'demote'
  | 'delete'
  | 'reset_passkey'
  | '2fa'

/** 只提交用户编辑接口接受的字段，未修改权限时保留原矩阵。 */
export async function saveUser(user: ManagedUser, permissionsChanged: boolean) {
  const { id, username, display_name, password, role, group, remark } = user
  const common = {
    username,
    display_name,
    password: password || undefined,
    admin_permissions: permissionsChanged && role === 10 ? user.admin_permissions : undefined
  }
  const url = '/api/user/'
  if (id) {
    const headers =
      password || common.admin_permissions
        ? await proofHeaders('admin.user.update', { user_id: id })
        : undefined
    return request.put({ url, headers, params: { ...common, id, group, remark } })
  }
  const headers = role === 10 ? await proofHeaders('admin.user.create', { role }) : undefined
  return request.post({ url, headers, params: { ...common, role } })
}

/** 将管理员操作与对应的验证范围及目标账号绑定。 */
export async function manageUser(id: number, action: UserAction) {
  const context = { user_id: id }
  if (action === 'reset_passkey' || action === '2fa') {
    const scope = action === '2fa' ? 'admin.user.2fa.disable' : 'admin.user.passkey.reset'
    return request.del({
      url: '/api/user/' + id + '/' + action,
      headers: await proofHeaders(scope, context)
    })
  }
  if (action === 'delete')
    return request.del({
      url: '/api/user/' + id,
      headers: await proofHeaders('admin.user.delete', context)
    })
  return request.post({
    url: '/api/user/manage',
    headers: await proofHeaders('admin.user.manage', { ...context, action }),
    params: { id, action }
  })
}

/** 区分内置账号绑定和自定义 OAuth 提供商。 */
export async function removeBinding(id: number, key: string | number) {
  const custom = typeof key === 'number'
  const headers = await proofHeaders(
    'admin.user.binding.clear',
    custom ? { user_id: id, provider_id: key } : { user_id: id, binding_type: key }
  )
  return request.del({
    url: '/api/user/' + id + (custom ? '/oauth' : '') + '/bindings/' + key,
    headers
  })
}
