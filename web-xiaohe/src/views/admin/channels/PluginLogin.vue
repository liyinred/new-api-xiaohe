<template>
  <ElDialog :model-value="true" :title="'插件登录 · ' + channel.name" @close="emit('close')">
    <ElForm v-loading="loading" label-position="top">
      <ElFormItem v-if="link" label="授权地址"
        ><ElLink type="primary" :href="link" target="_blank" rel="noopener noreferrer"
          >前往授权</ElLink
        ></ElFormItem
      >
      <ElFormItem v-if="step?.user_code" label="设备码">{{ step.user_code }}</ElFormItem>
      <ElFormItem v-if="step?.type === 'paste'" label="回调地址"
        ><ElInput v-model.trim="callback"
      /></ElFormItem>
      <ElFormItem
        v-for="item in step?.fields"
        :key="item.name"
        :label="item.name"
        :required="item.required"
        ><ElInput v-model="fields[item.name]" :type="item.type"
      /></ElFormItem>
      <ElButton
        v-if="step?.type === 'fields' || step?.type === 'paste'"
        type="primary"
        @click="advance(false)"
        >继续</ElButton
      >
      <ElText v-else>等待授权完成</ElText>
    </ElForm>
  </ElDialog>
</template>
<script setup lang="ts">
  import { base, type Channel } from '@/api/admin-channels'
  import request from '@/utils/http'
  import { pluginEvents, type Step } from './plugin'
  const props = defineProps<{ channel: Channel }>()
  const emit = defineEmits<{ close: []; changed: [] }>()
  const events = new BroadcastChannel(pluginEvents)
  const step = ref<Step>(),
    callback = ref(''),
    fields = ref<Record<string, string>>({}),
    loading = ref(false)
  const link = computed(() => {
    const url =
      step.value?.url || step.value?.verification_uri_complete || step.value?.verification_uri
    return url && /^https?:\/\//i.test(url) ? url : ''
  })
  const url = base + props.channel.id + '/plugin_login'
  let flow = '',
    timer: number | undefined,
    closed = false
  /** 仅在后端返回等待状态时继续轮询。 */
  function accept(next: Step) {
    if (closed) return
    window.clearTimeout(timer)
    if (next.type === 'done') {
      emit('changed')
      emit('close')
      return
    }
    if (next.type !== 'pending') step.value = next
    fields.value = {}
    if (['device', 'pending'].includes(next.type))
      timer = window.setTimeout(() => advance(true), Math.max(1, next.interval || 5) * 1000)
  }
  /** 继续本次设备授权、手动回调或凭证表单。 */
  async function advance(poll: boolean) {
    if (loading.value) return
    loading.value = !poll
    try {
      const input = poll
        ? { poll: true }
        : step.value?.type === 'paste'
          ? { callback_url: callback.value }
          : { fields: fields.value }
      const data = await request.post<{ step: Step }>({
        url: url + '/continue',
        params: { flow, input }
      })
      accept(data.step)
    } finally {
      loading.value = false
    }
  }
  onMounted(async () => {
    events.onmessage = ({ data }) => {
      if (
        data.channel_id === props.channel.id &&
        step.value?.type === 'redirect' &&
        link.value &&
        new URL(link.value).searchParams.get('state') === (data.state ?? null)
      )
        accept(data.step)
    }
    loading.value = true
    try {
      const result = await request.post<{ flow: string; step: Step }>({
        url,
        params: props.channel.channel_info?.is_multi_key ? { add: true } : { key_index: null }
      })
      flow = result.flow
      accept(result.step)
    } catch {
      emit('close')
    } finally {
      loading.value = false
    }
  })
  onUnmounted(() => {
    closed = true
    window.clearTimeout(timer)
    events.close()
  })
</script>
