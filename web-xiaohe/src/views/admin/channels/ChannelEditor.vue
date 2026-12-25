<template>
  <ElDialog
    :model-value="true"
    :title="id ? '编辑渠道' : '新增渠道'"
    class="w-11/12! max-w-3xl"
    align-center
    header-class="pb-0!"
    body-class="pt-0! pb-0!"
    @close="emit('close')"
  >
    <template #header="{ titleId, titleClass }">
      <div class="flex items-center gap-3">
        <span :id="titleId" :class="titleClass">{{ id ? '编辑渠道' : '新增渠道' }}</span>
        <ElTag v-if="id" type="info" size="small">ID {{ id }}</ElTag>
      </div>
    </template>
    <ElForm v-loading="loading" label-position="top" :model="form">
      <ElTabs v-model="tab">
        <ElTabPane label="基本信息" name="base">
          <div class="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            <ElFormItem label="渠道名称" required>
              <ElInput v-model.trim="form.name" placeholder="输入渠道名称" />
            </ElFormItem>
            <ElFormItem label="渠道类型">
              <ElSelect v-model="form.type" filterable :disabled="!sensitive">
                <ElOption
                  v-for="(name, value) in channelTypes"
                  :key="value"
                  :value="Number(value)"
                  :label="name"
                />
              </ElSelect>
            </ElFormItem>
          </div>
          <ElFormItem label="代理地址">
            <ElInput
              v-model.trim="form.base_url"
              :disabled="!sensitive"
              :placeholder="urls[form.type] || '使用默认地址'"
            >
              <template #prefix><ArtSvgIcon icon="ri:link" /></template>
            </ElInput>
          </ElFormItem>
          <template v-if="sensitive">
            <ElFormItem v-if="!id" label="添加方式">
              <ElRadioGroup v-model="mode">
                <ElRadio value="single">单个</ElRadio>
                <ElRadio value="batch">批量添加</ElRadio>
                <ElRadio value="multi_to_single">多密钥渠道</ElRadio>
              </ElRadioGroup>
              <ElCheckbox v-if="mode === 'batch'" v-model="prefix">将密钥前缀加入名称</ElCheckbox>
            </ElFormItem>
            <div v-if="multi" class="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
              <ElFormItem label="密钥分发">
                <ElRadioGroup v-model="rotation">
                  <ElRadioButton value="random">随机</ElRadioButton>
                  <ElRadioButton value="polling">轮询</ElRadioButton>
                </ElRadioGroup>
              </ElFormItem>
              <ElFormItem v-if="id" label="密钥更新方式">
                <ElRadioGroup v-model="keyMode">
                  <ElRadioButton value="append">追加</ElRadioButton>
                  <ElRadioButton value="replace">覆盖</ElRadioButton>
                </ElRadioGroup>
              </ElFormItem>
            </div>
            <ElFormItem label="密钥">
              <ElInput
                v-if="multi || mode === 'batch' || [33, 41, 57].includes(form.type)"
                v-model="form.key"
                type="textarea"
                :autosize="{ minRows: 2, maxRows: 6 }"
                autocomplete="new-password"
                :placeholder="
                  id
                    ? '留空保留原密钥'
                    : multi || mode === 'batch'
                      ? '每行输入一条密钥'
                      : '输入渠道凭据'
                "
              />
              <ElInput
                v-else
                v-model="form.key"
                type="password"
                show-password
                autocomplete="new-password"
                :placeholder="id ? '留空保留原密钥' : '输入渠道密钥'"
              >
                <template #prefix><ArtSvgIcon icon="ri:key-2-line" /></template>
              </ElInput>
            </ElFormItem>
          </template>
          <div class="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            <ElFormItem label="分组" required>
              <ElSelect
                v-model="groups"
                multiple
                filterable
                allow-create
                collapse-tags
                collapse-tags-tooltip
                placeholder="选择或输入分组"
              >
                <ElOption v-for="item in groupOptions" :key="item" :value="item" />
              </ElSelect>
            </ElFormItem>
            <ElFormItem label="测试模型">
              <ElSelect
                v-model="form.test_model"
                clearable
                filterable
                allow-create
                placeholder="选择或输入测试模型"
              >
                <ElOption v-for="item in models" :key="item" :value="item" />
              </ElSelect>
            </ElFormItem>
          </div>
          <ElFormItem required>
            <template #label
              >模型 <ElText type="info" size="small">已选 {{ models.length }} 个</ElText></template
            >
            <ElSelect
              v-model="models"
              filterable
              multiple
              collapse-tags
              collapse-tags-tooltip
              allow-create
              default-first-option
              placeholder="搜索模型，或输入名称后按回车添加"
            >
              <ElOption v-for="model in choices" :key="model" :value="model" />
            </ElSelect>
            <div class="mt-2 flex flex-wrap items-center gap-3">
              <ElButton
                v-if="useSavedChannel ? operate : sensitive"
                link
                type="primary"
                :loading="fetching"
                @click="discover"
              >
                <ArtSvgIcon
                  v-if="!fetching"
                  icon="ri:download-cloud-2-line"
                  class="mr-1"
                />获取上游模型
              </ElButton>
              <ElButton
                v-if="upstream.length"
                link
                type="primary"
                class="ml-0!"
                @click="models = Array.from(new Set([...models, ...upstream]))"
                >加入全部上游模型（{{ upstream.length }}）</ElButton
              >
              <ElButton link class="ml-0!" @click="paste"
                ><ArtSvgIcon icon="ri:file-list-3-line" class="mr-1" />批量输入</ElButton
              >
            </div>
          </ElFormItem>
        </ElTabPane>
        <ElTabPane label="调度与管理" name="routing">
          <div class="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            <ElFormItem label="优先级"
              ><ElInputNumber v-model="form.priority" controls-position="right" class="w-full!"
            /></ElFormItem>
            <ElFormItem label="权重"
              ><ElInputNumber
                v-model="form.weight"
                :min="0"
                controls-position="right"
                class="w-full!"
            /></ElFormItem>
            <ElFormItem label="标签"
              ><ElInput v-model.trim="form.tag" placeholder="输入渠道标签"
            /></ElFormItem>
            <ElFormItem label="自动禁用"
              ><ElSwitch v-model="form.auto_ban" :active-value="1" :inactive-value="0"
            /></ElFormItem>
          </div>
          <ElFormItem label="备注"
            ><ElInput
              v-model="form.remark"
              type="textarea"
              :autosize="{ minRows: 3, maxRows: 6 }"
              placeholder="记录渠道用途或维护说明"
          /></ElFormItem>
        </ElTabPane>
        <ElTabPane label="高级设置" name="advanced">
          <template v-if="sensitive">
            <ElFormItem label="OpenAI 组织"
              ><ElInput v-model="form.openai_organization" placeholder="输入组织 ID（可选）"
            /></ElFormItem>
            <ElFormItem label="其他参数"
              ><ElInput v-model="form.other" type="textarea" :autosize="{ minRows: 2, maxRows: 6 }"
            /></ElFormItem>
          </template>
          <ElFormItem label="配置项">
            <ElSelect v-model="activeJson">
              <ElOption
                v-for="key in visibleKeys"
                :key="key"
                :value="key"
                :label="jsonFields[key]"
              />
            </ElSelect>
          </ElFormItem>
          <ElFormItem :label="jsonFields[activeJson] + '（JSON）'">
            <ElInput
              :key="activeJson"
              v-model="form[activeJson]"
              type="textarea"
              :autosize="{ minRows: 6, maxRows: 12 }"
              placeholder="{}"
              spellcheck="false"
            />
          </ElFormItem>
        </ElTabPane>
      </ElTabs>
    </ElForm>
    <template #footer>
      <ElButton @click="emit('close')">取消</ElButton>
      <ElButton type="primary" :disabled="loading" :loading="busy" @click="submit">{{
        id ? '保存修改' : '新增渠道'
      }}</ElButton>
    </template>
  </ElDialog>
</template>
<script setup lang="ts">
  import { ElMessage, ElMessageBox } from 'element-plus'
  import {
    base,
    channelTypes,
    jsonFields,
    saveChannel,
    previewChannelModels,
    advancedCustomType,
    type Channel
  } from '@/api/admin-channels'
  import { splitValues, useAdminAction } from '../shared'
  import request from '@/utils/http'
  const props = defineProps<{
    id: number
    operate: boolean
    sensitive: boolean
    groupOptions: string[]
  }>()
  const savedType = ref<number>()
  // 只有原渠道和当前表单均为高级自定义时，预览接口才允许携带已保存的渠道 ID。
  const useSavedChannel = computed(
    () =>
      !!props.id &&
      (!props.sensitive ||
        savedType.value !== advancedCustomType ||
        form.value.type !== advancedCustomType)
  )
  const emit = defineEmits<{ close: []; saved: [] }>()
  const { busy, run } = useAdminAction(() => emit('saved'))
  const loading = ref(true),
    fetching = ref(false)
  const mode = ref('single'),
    rotation = ref('random'),
    keyMode = ref('append'),
    prefix = ref(false),
    tab = ref('base')
  const groups = ref(['default']),
    models = ref<string[]>([]),
    known = ref<string[]>([]),
    upstream = ref<string[]>([])
  const urls = ref<Record<number, string>>({})
  const form = ref<Channel>({
    id: 0,
    type: 1,
    name: '',
    key: '',
    group: 'default',
    models: '',
    status: 1,
    priority: 0,
    weight: 0,
    auto_ban: 1,
    tag: '',
    remark: '',
    base_url: '',
    other: '',
    test_model: '',
    openai_organization: '',
    model_mapping: '',
    status_code_mapping: '',
    param_override: '',
    header_override: '',
    setting: '{}',
    settings: '{}'
  })
  const multi = computed(
    () => mode.value === 'multi_to_single' || form.value.channel_info?.is_multi_key
  )
  const choices = computed(() =>
    Array.from(new Set([...upstream.value, ...models.value, ...known.value]))
  )
  const visibleKeys = (Object.keys(jsonFields) as (keyof typeof jsonFields)[]).filter(
    (key) => props.sensitive || ['model_mapping', 'status_code_mapping'].includes(key)
  )
  const activeJson = ref<keyof typeof jsonFields>('model_mapping')
  /** 详情与选项分开加载，避免辅助数据失败导致编辑内容丢失。 */
  async function initialize() {
    request
      .get<Record<number, string>>({ url: base + 'default_base_urls' })
      .then((data) => (urls.value = data))
    request
      .get<{ id: string }[]>({ url: base + 'models' })
      .then((data) => (known.value = data.map((item) => item.id)))
    try {
      if (props.id) {
        const data = await request.get<Channel>({ url: base + props.id })
        savedType.value = data.type
        form.value = { ...data, key: '' }
        models.value = splitValues(data.models)
        groups.value = splitValues(data.group)
        rotation.value = data.channel_info?.multi_key_mode || 'random'
      }
    } catch {
      emit('close')
    } finally {
      loading.value = false
    }
  }
  onMounted(initialize)
  /** 普通渠道编辑时使用已保存的配置，新增和高级自定义预览使用表单配置。 */
  async function discover() {
    fetching.value = true
    upstream.value = []
    try {
      upstream.value = useSavedChannel.value
        ? await request.get<string[]>({ url: base + 'fetch_models/' + props.id })
        : await previewChannelModels(form.value)
      ElMessage.success('获取到 ' + upstream.value.length + ' 个模型')
    } catch (error) {
      if (error instanceof SyntaxError) ElMessage.warning('请检查渠道设置 JSON')
    } finally {
      fetching.value = false
    }
  }
  /** 按换行或逗号批量合并模型。 */
  async function paste() {
    const input = await ElMessageBox.prompt('每行一个模型，也可用逗号分隔', '批量输入', {
      inputType: 'textarea'
    }).catch(() => null)
    if (input)
      models.value = Array.from(
        new Set([...models.value, ...splitValues(input.value.replaceAll('\n', ','))])
      )
  }
  /** 校验必填项和 JSON 后保存当前渠道。 */
  async function submit() {
    const data = form.value
    if (!data.name || !groups.value.length || !models.value.length) {
      tab.value = 'base'
      return ElMessage.warning('请填写名称、分组和模型')
    }
    for (const key of visibleKeys) {
      try {
        if (data[key]) JSON.parse(data[key])
      } catch {
        tab.value = 'advanced'
        activeJson.value = key
        return ElMessage.warning(jsonFields[key] + ' JSON 格式错误')
      }
    }
    data.group = groups.value.join(',')
    data.models = models.value.join(',')
    await run(
      () =>
        saveChannel(data, mode.value, rotation.value, keyMode.value, props.sensitive, prefix.value),
      data.key && props.id && (!multi.value || keyMode.value === 'replace')
        ? '确认覆盖原有密钥？'
        : undefined
    )
  }
</script>
