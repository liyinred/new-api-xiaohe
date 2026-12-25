<template>
  <ElCard shadow="never" v-loading="loading">
    <ElResult v-if="failed" icon="error" title="系统设置加载失败"
      ><template #extra><ElButton @click="load">重新加载</ElButton></template></ElResult
    >
    <template v-else-if="!loading">
      <ElTabs v-if="categories.length > 1" :model-value="category" :before-leave="switchCategory">
        <ElTabPane v-for="name in categories" :key="name" :name="name" :label="name" />
      </ElTabs>
      <ElSpace v-else class="mb-4"
        ><ElText tag="b" size="large">{{ panel.title }}</ElText></ElSpace
      >
      <ComplianceNotice v-if="category === '支付网关'" :source="source" @confirmed="load" />
      <ElTabs v-if="children.length > 1" :model-value="panel.id" :before-leave="switchPanel">
        <ElTabPane v-for="item in children" :key="item.id" :name="item.id" :label="item.title" />
      </ElTabs>
      <ElForm
        :key="panel.id"
        label-position="top"
        :disabled="busy || paymentLocked"
        @submit.prevent="save"
      >
        <ElAlert
          v-if="panel.id === 'quota'"
          class="mb-4"
          :closable="false"
          type="info"
          :title="
            '每美元对应 ' + source.QuotaPerUnit + ' 额度。邀请奖励需要先在支付网关确认合规声明。'
          "
        />
        <ElFormItem v-if="callback" :label="panel.callback ? '授权回调地址' : 'Webhook 地址'">
          <ElInput readonly :model-value="callback"
            ><template #append><ElButton @click="copy">复制</ElButton></template></ElInput
          >
        </ElFormItem>
        <div class="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <div
            v-for="[key, label, kind] in fields"
            :key="key"
            :class="{
              'sm:col-span-2':
                kind === 'map' || kind === 'list' || kind === 'domains' || kind === 'memo'
            }"
          >
            <ElFormItem :label="label">
              <ElSwitch
                v-if="kind === 'switch'"
                v-model="draft[key]"
                active-value="true"
                inactive-value="false"
              />
              <ElSelect v-else-if="Array.isArray(kind)" v-model="draft[key]"
                ><ElOption
                  v-for="opt in kind"
                  :key="opt"
                  :value="opt"
                  :label="optionLabels[opt] || opt"
              /></ElSelect>
              <ElSelect
                v-else-if="kind === 'domains'"
                v-model="domains"
                multiple
                filterable
                allow-create
                default-first-option
                placeholder="输入域名后按回车添加"
              />
              <CollectionInput
                v-else-if="kind === 'map' || kind === 'list'"
                v-model="draft[key]"
                :field="key"
                :list="kind === 'list'"
              />
              <ElInput
                v-else-if="kind === 'secret' && /private_?key$/i.test(key)"
                v-model="draft[key]"
                type="textarea"
                :autosize="{ minRows: 2, maxRows: 6 }"
                autocomplete="off"
                placeholder="粘贴完整私钥，留空保留原值"
              />
              <ElInput
                v-else-if="kind === 'secret'"
                v-model="draft[key]"
                type="password"
                show-password
                autocomplete="new-password"
                placeholder="留空保留原值"
              />
              <ElInput v-else-if="kind === 'memo'" v-model="draft[key]" type="textarea" autosize />
              <ElInput
                v-else-if="kind === 'number' || kind === 'integer' || kind === 'usd'"
                v-model="draft[key]"
                :disabled="
                  busy ||
                  paymentLocked ||
                  (!compliant && ['QuotaForInviter', 'QuotaForInvitee'].includes(key))
                "
                type="number"
                min="0"
                :step="kind === 'integer' ? 1 : 'any'"
              />
              <ElInput v-else-if="key === 'oidc.well_known'" v-model.trim="draft[key]"
                ><template #append
                  ><ElButton :disabled="!draft[key]" @click="findEndpoints"
                    >自动发现</ElButton
                  ></template
                ></ElInput
              >
              <ElInput v-else v-model.trim="draft[key]" />
            </ElFormItem>
          </div>
        </div>
        <PancakeActions v-if="panel.id === 'pancake'" :draft="draft" />
        <ElSpace wrap
          ><ElButton type="primary" native-type="submit" :loading="busy" :disabled="!dirty"
            >保存设置</ElButton
          >
          <ElButton :disabled="!dirty" @click="reset">撤销更改</ElButton></ElSpace
        >
      </ElForm>
    </template>
  </ElCard>
</template>
<script setup lang="ts">
  import { ElMessage, ElMessageBox } from 'element-plus'
  import { onBeforeRouteLeave } from 'vue-router'
  import { copyToClipboard } from '@/utils/clipboard'
  import { splitValues } from '../admin/shared'
  import { pages, isVisible, type Panel, type Values } from './sections'
  import {
    readOptions,
    createDraft,
    changesFor,
    writeOptions,
    discover,
    complianceConfirmed
  } from './options'
  import CollectionInput from './CollectionInput.vue'
  import ComplianceNotice from './ComplianceNotice.vue'
  import PancakeActions from './PancakeActions.vue'
  import { savePancake } from './pancake'

  const props = defineProps<{ page: keyof typeof pages }>()
  const panels = pages[props.page]
  const categories = [...new Set(panels.map((p) => p.category || p.title))]
  const panel = ref<Panel>(panels[0])
  const category = computed(() => panel.value.category || panel.value.title)
  const children = computed(() => panels.filter((p) => (p.category || p.title) === category.value))
  const source = ref<Values>({}),
    draft = ref<Values>({}),
    baseline = ref<Values>({})
  const loading = ref(true),
    failed = ref(false),
    busy = ref(false)
  const compliant = computed(() => complianceConfirmed(source.value))
  const paymentLocked = computed(() => category.value === '支付网关' && !compliant.value)
  const optionLabels: Values = {
    smtp: 'SMTP',
    resend: 'Resend',
    USD: '美元',
    CNY: '人民币',
    CUSTOM: '自定义货币',
    TOKENS: '原始额度'
  }
  const fields = computed(() => panel.value.fields.filter(([key]) => isVisible(key, draft.value)))
  const dirty = computed(() =>
    Object.keys(draft.value).some((key) => draft.value[key] !== baseline.value[key])
  )
  const domains = computed({
    get: () => splitValues(draft.value.EmailDomainWhitelist),
    set: (values: string[]) => {
      draft.value.EmailDomainWhitelist = [...new Set(values.flatMap(splitValues))].join(',')
    }
  })
  const callback = computed(() => {
    const base = (source.value.ServerAddress || window.location.origin).replace(/\/+$/, '')
    if (panel.value.callback) return base + '/oauth/' + panel.value.callback
    return ['creem', 'stripe'].includes(panel.value.id)
      ? base + '/api/' + panel.value.id + '/webhook'
      : ''
  })
  /** 复制当前服务对应的完整回调地址。 */
  async function copy() {
    if (await copyToClipboard(callback.value)) ElMessage.success('已复制')
    else ElMessage.warning('复制失败，请手动复制')
  }
  /** 用已保存的选项恢复表单，清除临时凭证。 */
  function reset() {
    discovered.value = ''
    baseline.value = createDraft(panel.value, source.value)
    draft.value = { ...baseline.value }
  }
  /** 加载设置快照，读取失败时禁止从空白表单保存。 */
  async function load() {
    loading.value = true
    try {
      source.value = await readOptions()
      reset()
      failed.value = false
    } catch {
      failed.value = true
    } finally {
      loading.value = false
    }
  }
  onMounted(load)
  /** 切换页面或选项卡前检查未保存内容。 */
  async function leave() {
    if (busy.value) return false
    if (!dirty.value) return true
    return ElMessageBox.confirm('当前设置还没有保存，确定放弃更改？', '离开设置', {
      type: 'warning'
    })
      .then(() => true)
      .catch(() => false)
  }
  onBeforeRouteLeave(leave)
  /** 选择分类时打开该分类下首个设置面板。 */
  function switchCategory(name: string | number) {
    return switchPanel(panels.find((p) => (p.category || p.title) === name)!.id)
  }
  /** 按面板独立初始化表单，避免跨服务提交。 */
  async function switchPanel(id: string | number) {
    if (!(await leave())) return false
    panel.value = panels.find((p) => p.id === id)!
    reset()
    return true
  }
  const discovered = ref('')
  /** 解析 OIDC 元数据并允许用户在保存前检查端点。 */
  async function findEndpoints() {
    busy.value = true
    try {
      await discover(draft.value)
      discovered.value = draft.value['oidc.well_known']
      return true
    } catch {
      ElMessage.error('无法获取 OIDC 端点，请检查发现地址、文档及跨域配置')
      return false
    } finally {
      busy.value = false
    }
  }
  /** 仅提交当前设置面板的变更，保留失败时尚未写入的内容。 */
  async function save() {
    if (busy.value || paymentLocked.value) return
    const url = draft.value['oidc.well_known']
    if (
      url &&
      url !== discovered.value &&
      (url !== baseline.value['oidc.well_known'] ||
        (draft.value['oidc.enabled'] === 'true' && baseline.value['oidc.enabled'] !== 'true')) &&
      !(await findEndpoints())
    )
      return
    let entries: string[][]
    try {
      entries = changesFor(panel.value, draft.value, source.value)
    } catch (error) {
      return ElMessage.warning((error as Error).message)
    }
    if (!entries.length) return ElMessage.info('没有需要提交的更改')
    busy.value = true
    try {
      if (entries.some(([k, v]) => k === 'PasswordLoginEnabled' && v === 'false')) {
        await ElMessageBox.confirm(
          '关闭密码登录前，请确认管理员已有可用的其他登录方式。',
          '关闭密码登录',
          { type: 'warning' }
        )
      }
      if (panel.value.id === 'pancake') {
        await savePancake(draft.value)
        await load()
      } else {
        await writeOptions(entries, source.value)
        reset()
      }
      ElMessage.success('设置已保存')
    } catch (error) {
      if (error !== 'cancel' && error !== 'close')
        ElMessage.warning('未全部保存，请检查已提交的字段后重试')
    } finally {
      busy.value = false
    }
  }
</script>
