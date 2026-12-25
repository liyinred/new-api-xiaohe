<template>
  <ElAlert
    class="mb-4"
    :type="confirmed ? 'success' : 'warning'"
    :closable="false"
    :title="confirmed ? '已确认支付合规声明' : '启用支付、兑换、订阅和邀请奖励前，请确认合规声明'"
  >
    <template v-if="confirmed"
      >确认人 ID {{ source['payment_setting.compliance_confirmed_by'] }} ·
      {{
        new Date(Number(source['payment_setting.compliance_confirmed_at']) * 1000).toLocaleString()
      }}</template
    >
    <ElButton v-else link type="primary" :loading="busy" @click="confirm">阅读并确认</ElButton>
  </ElAlert>
</template>
<script setup lang="ts">
  import { ElMessageBox } from 'element-plus'
  import request from '@/utils/http'
  import { endpoint, complianceConfirmed } from './options'
  import type { Values } from './sections'
  const props = defineProps<{ source: Values }>()
  const emit = defineEmits<{ confirmed: [] }>()
  const confirmed = computed(() => complianceConfirmed(props.source))
  const busy = ref(false)
  /** 由管理员明确输入承担责任的声明后调用专用确认接口。 */
  async function confirm() {
    const phrase = '我已了解相关风险并承担部署、运营和收费的法律责任'
    const answer = await ElMessageBox.prompt(
      '启用前请核实经营资质、支付服务条款、数据保护及所在地监管要求。系统不提供合规保证。确认记录将包含账号、时间和 IP。请完整输入“' +
        phrase +
        '”。',
      '支付合规声明',
      {
        inputValidator: (value) => value === phrase || '请完整输入声明',
        confirmButtonText: '确认并启用',
        type: 'warning'
      }
    ).catch(() => null)
    if (!answer) return
    busy.value = true
    try {
      await request.post({ url: endpoint + 'payment_compliance', params: { confirmed: true } })
      emit('confirmed')
    } finally {
      busy.value = false
    }
  }
</script>
