<template>
  <ElForm label-position="top"
    ><ElFormItem label="上游渠道">
      <ElSelect v-model="source" filterable :disabled="loading || busy" @change="reset"
        ><ElOption
          v-for="channel in channels"
          :key="channel.id"
          :label="channel.name"
          :value="channel.id"
      /></ElSelect>
    </ElFormItem>
    <ElButton :disabled="!source" :loading="loading" @click="preview">比较价格</ElButton>
    <ElTable :data="rows" @selection-change="selected = $event">
      <ElTableColumn type="selection" /><ElTableColumn prop="model_name" label="模型" />
      <ElTableColumn label="当前配置"
        ><template #default="{ row }">{{ JSON.stringify(row.current) }}</template></ElTableColumn
      >
      <ElTableColumn label="同步后配置"
        ><template #default="{ row }">{{ JSON.stringify(row.pricing) }}</template></ElTableColumn
      >
    </ElTable>
    <ElButton type="primary" :loading="busy" :disabled="!selected.length || loading" @click="apply"
      >同步所选价格</ElButton
    >
  </ElForm>
</template>
<script setup lang="ts">
  import request from '@/utils/http'
  import { useAdminAction } from '../shared'
  import { ElMessage } from 'element-plus'
  import {
    readPricing,
    updatePricing,
    type Pricing as Values,
    type PriceChange
  } from '@/api/model-pricing'
  interface Change extends PriceChange {
    current: Values
  }
  const emit = defineEmits<{ changed: [] }>()
  const source = ref<number>()
  const channels = ref<{ id: number; name: string; base_url: string; type: number }[]>([])
  const rows = ref<Change[]>([]),
    selected = ref<Change[]>([])
  const loading = ref(false)
  const { busy, run } = useAdminAction(() => emit('changed'))
  const mapping: Record<string, string> = {
    model_price: 'ModelPrice',
    model_ratio: 'ModelRatio',
    completion_ratio: 'CompletionRatio',
    cache_ratio: 'CacheRatio',
    create_cache_ratio: 'CreateCacheRatio',
    image_ratio: 'ImageRatio',
    audio_ratio: 'AudioRatio',
    audio_completion_ratio: 'AudioCompletionRatio',
    billing_mode: 'billing_setting.billing_mode',
    billing_expr: 'billing_setting.billing_expr'
  }
  onMounted(async () => (channels.value = await request.get({ url: '/api/ratio_sync/channels' })))
  /** 切换价格来源后清除旧的可提交快照。 */
  function reset() {
    rows.value = []
    selected.value = []
  }
  /** 以单个来源的完整价格为基准，保留插件独立计价配置。 */
  async function preview() {
    const channel = channels.value.find((item) => item.id === source.value)
    if (!channel) return
    const presets: Record<number, string> = {
      [-100]: '/llm-metadata/api/newapi/ratio_config-v1-base.json',
      [-101]: '/api.json'
    }
    const endpoint = presets[channel.id] || (channel.type === 20 ? 'openrouter' : '/api/pricing')
    loading.value = true
    reset()
    try {
      const [{ entries, empty_version }, { prices, test_results }] = await Promise.all([
        readPricing(),
        request.post<{
          prices: Record<string, { upstreams: Record<string, Values> }>
          test_results: { status: string }[]
        }>({ url: '/api/ratio_sync/fetch', params: { upstreams: [{ ...channel, endpoint }] } })
      ])
      const existing = new Map(entries.map((item) => [item.model_name, item]))
      for (const [model_name, item] of Object.entries(prices ?? {})) {
        const upstream = Object.values(item.upstreams)[0]
        if (
          !upstream ||
          (!('model_ratio' in upstream) && !('model_price' in upstream) && !upstream.billing_expr)
        )
          continue
        const entry = existing.get(model_name)
        const current = entry?.configured ?? {}
        const pricing = Object.fromEntries(
          Object.entries(current).filter(([key]) => !Object.values(mapping).includes(key))
        )
        for (const [key, value] of Object.entries(upstream))
          if (mapping[key] && value != null) pricing[mapping[key]] = value
        rows.value.push({
          model_name,
          expected_version: entry?.version || empty_version,
          current,
          pricing
        })
      }
      if (!rows.value.length)
        ElMessage.info(
          test_results?.some((item) => item.status === 'error')
            ? '上游查询失败'
            : '没有可同步的价格差异'
        )
    } finally {
      loading.value = false
    }
  }
  /** 提交前再次确认，服务端按模型版本检查并发修改。 */
  function apply() {
    const changes = selected.value.map(({ model_name, expected_version, pricing }) => ({
      model_name,
      expected_version,
      pricing
    }))
    return run(
      () => updatePricing(changes),
      '确认使用上游价格替换 ' + changes.length + ' 个模型的计费配置？'
    )
  }
</script>
