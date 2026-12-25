let pending: { path: string; search: string } | undefined

/** 在创建 Hash 路由前接收渠道插件的 OAuth 回调，授权参数只在内存中传递。 */
export function capturePluginCallback() {
  const { pathname, search } = window.location
  if (!/^\/oauth\/plugin\/[^/]+\/callback$/.test(pathname)) return
  pending = { path: pathname, search }
  history.replaceState(null, '', import.meta.env.BASE_URL + '#/admin/channels')
}

/** 仅向当前窗口的渠道页交付一次回调。 */
export function takePluginCallback() {
  const callback = pending
  pending = undefined
  return callback
}
