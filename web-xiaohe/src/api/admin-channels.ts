import request from '@/utils/http'
// 与后端 constant/channel.go 的渠道类型编号一致。
export const channelTypes: Record<number, string> = {
  '1': 'OpenAI',
  '2': 'Midjourney',
  '3': 'Azure',
  '4': 'Ollama',
  '5': 'MidjourneyPlus',
  '6': 'OpenAIMax',
  '7': 'OhMyGPT',
  '8': 'Custom',
  '9': 'AILS',
  '10': 'AIProxy',
  '11': 'PaLM',
  '12': 'API2GPT',
  '13': 'AIGC2D',
  '14': 'Anthropic',
  '15': 'Baidu',
  '16': 'Zhipu',
  '17': 'Ali',
  '18': 'Xunfei',
  '19': '360',
  '20': 'OpenRouter',
  '21': 'AIProxyLibrary',
  '22': 'FastGPT',
  '23': 'Tencent',
  '24': 'Gemini',
  '25': 'Moonshot',
  '26': 'ZhipuV4',
  '27': 'Perplexity',
  '31': 'LingYiWanWu',
  '33': 'AWS',
  '34': 'Cohere',
  '35': 'MiniMax',
  '36': 'SunoAPI',
  '37': 'Dify',
  '38': 'Jina',
  '40': 'SiliconFlow',
  '41': 'VertexAI',
  '42': 'Mistral',
  '43': 'DeepSeek',
  '44': 'MokaAI',
  '45': 'VolcEngine',
  '46': 'BaiduV2',
  '47': 'Xinference',
  '48': 'xAI',
  '49': 'Coze',
  '50': 'Kling',
  '51': 'Jimeng',
  '52': 'Vidu',
  '53': 'Submodel',
  '54': 'Doubao',
  '55': 'Sora',
  '56': 'Replicate',
  '57': 'ChatGPT Subscription (Codex)',
  '58': 'Advanced Custom',
  '59': 'Sub2API',
  '60': 'New API',
  '61': 'Task Plugin',
  '62': 'vLLM',
  '63': 'SGLang',
  '64': 'OpenCode'
}
export const base = '/api/channel/'
export const advancedCustomType = 58
export interface Channel {
  id: number
  type: number
  name: string
  key: string
  group: string
  models: string
  status: number
  priority: number
  weight: number
  tag: string
  auto_ban: number
  base_url: string
  remark: string
  test_model: string
  other: string
  openai_organization: string
  setting: string
  settings: string
  model_mapping: string
  status_code_mapping: string
  param_override: string
  header_override: string
  channel_info?: { is_multi_key: boolean; multi_key_mode: string }
}
/** 预览上游模型，已保存的高级自定义渠道由服务端读取原密钥。 */
export function previewChannelModels(channel: Channel) {
  const { id, type, base_url, key, header_override, setting, settings } = channel
  const config = JSON.parse(setting || '{}')
  const advanced =
    type === advancedCustomType ? JSON.parse(settings || '{}')?.advanced_custom : undefined
  return request.post<string[]>({
    url: base + 'fetch_models',
    params: {
      type,
      base_url,
      ...(id && type === advancedCustomType ? { channel_id: id } : { key }),
      header_override,
      proxy: config?.proxy,
      task_plugin_key: type === 61 ? config?.task_plugin_key : undefined,
      advanced_custom: JSON.stringify(advanced)
    }
  })
}

export const jsonFields = {
  model_mapping: '模型映射',
  status_code_mapping: '状态码映射',
  param_override: '参数覆盖',
  header_override: '请求头覆盖',
  setting: '渠道设置',
  settings: '供应商与上游同步设置'
}
export interface KeyStatus {
  index: number
  status: number
  reason: string
  key_preview: string
}

/** 按权限构造允许提交的字段，避免局部编辑覆盖隐藏的密钥和高级配置。 */
export function saveChannel(
  form: Channel,
  mode: string,
  rotation: string,
  keyMode: string,
  sensitive: boolean,
  prefix: boolean
) {
  const {
    id,
    name,
    type,
    group,
    models,
    priority,
    weight,
    auto_ban,
    tag,
    remark,
    test_model,
    model_mapping,
    status_code_mapping,
    base_url,
    other,
    openai_organization,
    setting,
    settings,
    param_override,
    header_override,
    key
  } = form
  const channel = {
    name,
    type,
    group,
    models,
    priority,
    weight,
    auto_ban,
    tag,
    remark,
    test_model,
    model_mapping,
    status_code_mapping,
    ...(sensitive
      ? {
          base_url,
          other,
          openai_organization,
          setting,
          settings,
          param_override,
          header_override,
          ...(key ? { key } : {})
        }
      : {})
  }
  if (id)
    return request.put({
      url: base,
      params: {
        id,
        ...channel,
        ...(form.channel_info?.is_multi_key && sensitive
          ? { multi_key_mode: rotation, key_mode: keyMode }
          : {})
      }
    })
  return request.post({
    url: base,
    params: { mode, channel, multi_key_mode: rotation, batch_add_set_key_prefix_2_name: prefix }
  })
}

/** 统一多密钥分页与启停操作，密钥索引使用服务端原值。 */
export function manageKeys(channel_id: number, action: string, page: number, key_index?: number) {
  return request.post<{ keys: KeyStatus[]; total: number }>({
    url: base + 'multi_key/manage',
    params: { channel_id, action, page, page_size: 10, key_index }
  })
}
