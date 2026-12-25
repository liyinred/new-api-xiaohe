<template>
  <div class="art-full-height">
    <AdminList
      ref="table"
      resource="models"
      :fields="fields"
      :filters="filters"
      :defaults="{ include_channel_models: true }"
    >
      <template #header>
        <ElSpace wrap>
          <ElButton @click="tool = 'sync'">同步资料</ElButton>
          <ElButton :disabled="!root" @click="tool = 'pricing'">同步价格</ElButton>
          <ElButton type="primary" @click="edit()">添加模型</ElButton>
        </ElSpace>
      </template>
      <template #model_name="{ row }"
        ><ElButton link type="primary" @click="showResult(row.model_name, row)">{{
          row.model_name
        }}</ElButton
        ><ElTag v-if="!row.id" type="warning">缺少元数据</ElTag></template
      >
      <template #vendor_id="{ row }">{{
        vendorList.find((v) => v.id === row.vendor_id)?.name || '未分配'
      }}</template>
      <template #square_state="{ row }">{{ states[row.square_state] || '—' }}</template>
      <template #status="{ row }"
        ><ElSwitch
          v-if="row.id"
          :model-value="row.status === 1"
          :disabled="busy"
          @change="toggle(row)"
      /></template>
      <template #sync_official="{ row }">{{ row.sync_official ? '开启' : '关闭' }}</template>
      <template #actions="{ row }"
        ><ElSpace wrap>
          <ElButton link type="primary" @click="edit(row.id, row.model_name)">{{
            row.id ? '编辑' : '补录'
          }}</ElButton>
          <ElButton link type="danger" v-if="row.id" :disabled="busy" @click="confirmDelete(row)"
            >删除</ElButton
          >
        </ElSpace></template
      >
    </AdminList>
    <ElDialog v-model="visible" :title="form.id ? '编辑模型' : '添加模型'" destroy-on-close>
      <ElForm label-width="auto" :model="form">
        <ElFormItem label="模型名称" required
          ><ElInput v-model.trim="form.model_name"
        /></ElFormItem>
        <ElFormItem label="匹配方式"
          ><ElSelect v-model="form.name_rule"
            ><ElOption
              v-for="(label, index) in rules"
              :key="label"
              :value="index"
              :label="label" /></ElSelect
        ></ElFormItem>
        <ElFormItem label="供应商"
          ><ElSelect v-model="form.vendor_id" filterable
            ><ElOption :value="0" label="未分配" /><ElOption
              v-for="item in vendorList"
              :key="item.id"
              :value="item.id"
              :label="item.name" /></ElSelect
        ></ElFormItem>
        <ElFormItem label="标签"
          ><ElInput v-model="form.tags" placeholder="多个标签用逗号分隔"
        /></ElFormItem>
        <ElFormItem label="端点配置"
          ><ElInput type="textarea" v-model="form.endpoints" placeholder="JSON，留空使用默认端点"
        /></ElFormItem>
        <ElFormItem label="启用"
          ><ElSwitch v-model="form.status" :active-value="1" :inactive-value="0"
        /></ElFormItem>
        <ElFormItem label="同步官方信息"
          ><ElSwitch v-model="form.sync_official" :active-value="1" :inactive-value="0"
        /></ElFormItem>
        <ElFormItem label="图标"><ElInput v-model.trim="form.icon" /></ElFormItem>
        <ElFormItem label="描述"><ElInput type="textarea" v-model="form.description" /></ElFormItem>
      </ElForm>
      <template #footer
        ><ElButton @click="visible = false">取消</ElButton
        ><ElButton type="primary" :loading="busy" @click="save">保存</ElButton></template
      >
    </ElDialog>
    <ElDialog v-model="deleting" title="确认删除">
      <p class="mb-3">确认删除模型「{{ target?.model_name }}」的元数据？</p>
      <ElCheckbox v-model="removeChannels">同时从渠道移除</ElCheckbox>
      <ElCheckbox v-if="root" v-model="removePricing">同时移除价格</ElCheckbox>
      <template #footer>
        <ElButton @click="deleting = false">取消</ElButton>
        <ElButton type="danger" :loading="busy" @click="remove">删除</ElButton>
      </template>
    </ElDialog>
    <ModelTools v-if="tool" :tool="tool" @close="tool = ''" @changed="reload" />
  </div>
</template>
<script setup lang="ts">
  import AdminList from '../AdminList.vue'
  import ModelTools from './ModelTools.vue'
  import request from '@/utils/http'
  import { models, vendorChoices, type Vendor, type Metadata } from '@/api/admin-models'
  import { actions, column, filter, showResult, useAdminAction } from '../shared'
  import { ElMessage } from 'element-plus'
  const tool = ref<'' | 'sync' | 'pricing'>('')
  const table = ref<InstanceType<typeof AdminList>>()
  const vendorList = ref<Vendor[]>([])
  const visible = ref(false),
    deleting = ref(false)
  const target = ref<Metadata>(),
    removeChannels = ref(false),
    removePricing = ref(false)
  const { run, busy, root } = useAdminAction(reload)
  const rules = ['精确', '前缀', '包含', '后缀']
  const states: Record<string, string> = {
    visible: '可见',
    hidden: '隐藏',
    unavailable: '不可用',
    partial: '部分可用'
  }
  const yesNo = [
    { label: '开启', value: 1 },
    { label: '关闭', value: 0 }
  ]
  const filters = computed(() => [
    filter('keyword', '模型名称'),
    filter(
      'vendor',
      '供应商',
      vendorList.value.map((v) => ({ value: v.id, label: v.name }))
    ),
    filter('status', '状态', yesNo),
    filter(
      'square_state',
      '广场状态',
      Object.entries(states).map(([value, label]) => ({ value, label }))
    ),
    filter('sync_official', '官方同步', yesNo)
  ])
  const fields = [
    column('id', 'ID'),
    column('model_name', '模型', true),
    column('vendor_id', '供应商', true),
    column('tags', '标签'),
    column('configured_channel_count', '渠道数'),
    column('status', '状态', true),
    column('square_state', '广场状态', true),
    column('sync_official', '官方同步', true),
    column('description', '描述'),
    actions
  ]
  const form = ref(defaults())
  /** 创建模型元数据表单的默认值。 */
  function defaults() {
    return {
      id: 0,
      model_name: '',
      name_rule: 0,
      vendor_id: 0,
      tags: '',
      icon: '',
      description: '',
      endpoints: '',
      status: 1,
      sync_official: 1
    }
  }
  /** 保存后更新当前页以及筛选项中的供应商。 */
  async function reload() {
    table.value?.refresh()
    vendorList.value = await vendorChoices()
  }
  onMounted(async () => {
    vendorList.value = await vendorChoices()
  })
  /** 使用最新版本详情打开编辑表单。 */
  async function edit(id = 0, name = '') {
    form.value = {
      ...defaults(),
      model_name: name,
      ...(id ? await request.get<Metadata>({ url: models + id }) : {})
    }
    visible.value = true
  }
  /** 只提交模型可编辑字段，排除详情中的统计信息。 */
  async function save() {
    const {
      id,
      model_name,
      name_rule,
      vendor_id,
      tags,
      icon,
      description,
      endpoints,
      status,
      sync_official
    } = form.value
    if (!model_name) return ElMessage.warning('请填写模型名称')
    const params = {
      id,
      model_name,
      name_rule,
      vendor_id,
      tags,
      icon,
      description,
      endpoints,
      status,
      sync_official
    }
    if (
      await run(async () => {
        if (endpoints) JSON.parse(endpoints)
        await request.request({
          url: models,
          method: id ? 'PUT' : 'POST',
          params
        })
      })
    )
      visible.value = false
  }
  /** 仅更新启用状态，保留原元数据。 */
  function toggle(row: Metadata) {
    return run(() =>
      request.put({
        url: models + '?status_only=true',
        params: { id: row.id, status: 1 - row.status }
      })
    )
  }
  /** 打开单个模型的删除确认框，重置关联清理选项。 */
  function confirmDelete(row: Metadata) {
    target.value = row
    removeChannels.value = false
    removePricing.value = false
    deleting.value = true
  }
  /** 仅删除当前模型及明确勾选的关联数据。 */
  async function remove() {
    const id = target.value?.id
    if (!id) return
    if (
      await run(() =>
        request.post({
          url: models + 'delete',
          params: {
            model_ids: [id],
            remove_from_channels: removeChannels.value,
            remove_pricing: root.value && removePricing.value
          }
        })
      )
    )
      deleting.value = false
  }
</script>
