import type { AppRouteRecord } from '@/types/router'

const roles = ['R_SUPER', 'R_ADMIN']

/** 创建使用纯文字标签的管理员子路由。 */
function adminPage(path: string, name: string): AppRouteRecord {
  return {
    path,
    name,
    component: path === 'users' ? '/system/user' : '/admin/' + path,
    meta: { title: `menus.admin.${path}`, roles, keepAlive: false }
  }
}

export const adminRoutes: AppRouteRecord = {
  name: 'Administration',
  path: '/admin',
  redirect: '/admin/channels',
  component: '/index/index',
  meta: { title: 'menus.admin.title', icon: 'ri:admin-line', roles },
  children: [
    adminPage('channels', 'AdminChannels'),
    adminPage('models', 'AdminModels'),
    adminPage('users', 'AdminUsers')
  ]
}
