import request from '@/utils/http'
import { takePluginCallback } from '@/router/plugin-callback'
import { ElMessage } from 'element-plus'
import { base } from '@/api/admin-channels'
export const pluginEvents = 'xiaohe-channel-login'
export interface Step {
  type: 'redirect' | 'paste' | 'device' | 'pending' | 'fields' | 'done'
  url?: string
  user_code?: string
  verification_uri?: string
  verification_uri_complete?: string
  interval?: number
  fields?: { name: string; type: 'text' | 'password' | 'textarea'; required?: boolean }[]
}

/** 将插件回调交给同源后端，并通知正在等待的渠道编辑窗口。 */
export async function finishPluginLogin() {
  const callback = takePluginCallback()
  if (!callback) return
  const params = Object.fromEntries(new URLSearchParams(callback.search))
  const plugin = decodeURIComponent(callback.path.split('/')[3])
  const data = await request.post<{ channel_id: number; step: Step }>({
    url: base + 'plugin_login/callback',
    params: { plugin, params }
  })
  const channel = new BroadcastChannel(pluginEvents)
  channel.postMessage({ ...data, state: params.state })
  channel.close()
  ElMessage.success('授权已接收，请返回原渠道页面')
}
