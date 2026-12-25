import type { AppRouteRecord } from '@/types/router'

const roles = ['R_SUPER']
const pages = ['billing', 'auth', 'oauth', 'email']

export const settingsRoutes: AppRouteRecord = {
  name: 'SystemSettings',
  path: '/system-settings',
  component: '/index/index',
  redirect: '/system-settings/billing',
  meta: { title: 'menus.systemSettings.title', icon: 'ri:settings-3-line', roles },
  children: pages.map((path) => ({
    path,
    name: 'SystemSettings_' + path,
    component: '/system-settings/' + path,
    meta: { title: 'menus.systemSettings.' + path, roles, keepAlive: false }
  }))
}
