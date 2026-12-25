<template>
  <ElDialog
    :model-value="true"
    :title="tool === 'sync' ? '同步资料' : '同步价格'"
    @close="emit('close')"
  >
    <div v-loading="loading">
      <template v-if="tool === 'sync'">
        <div class="mb-3 grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
          <ElSelect v-model="locale" aria-label="资料语言" @change="load">
            <ElOption value="zh" label="中文" />
            <ElOption value="en" label="English" />
            <ElOption value="ja" label="日本語" />
          </ElSelect>
          <ElText>已选择 {{ selected.length }} 个模型</ElText>
        </div>
        <ElTable :data="candidates" @selection-change="selected = $event">
          <ElTableColumn type="selection" />
          <ElTableColumn label="模型" prop="model_name" />
          <ElTableColumn label="变更"
            ><template #default="{ row }"
              ><ElTag v-if="row.kind === 'create'">新增</ElTag>
              <ElCheckboxGroup v-else v-model="fields[row.model_name]"
                ><ElCheckbox v-for="item in row.fields" :key="item.field" :value="item.field"
                  >{{ item.field }} · {{ item.local }} → {{ item.upstream }}</ElCheckbox
                ></ElCheckboxGroup
              >
            </template></ElTableColumn
          >
        </ElTable>
      </template>
      <PriceSync v-if="tool === 'pricing'" @changed="done" />
    </div>
    <template #footer
      ><ElButton @click="emit('close')">关闭</ElButton>
      <ElButton
        v-if="tool === 'sync'"
        type="primary"
        :loading="busy"
        :disabled="loading || !loaded || !selected.length"
        @click="submit"
        >同步所选</ElButton
      ></template
    >
  </ElDialog>
</template>
<script setup lang="ts">
  import request from '@/utils/http'
  import { models, syncMetadata, type Candidate } from '@/api/admin-models'
  import { useAdminAction } from '../shared'
  import { ElMessage } from 'element-plus'
  import PriceSync from './PriceSync.vue'
  const props = defineProps<{ tool: 'sync' | 'pricing' }>()
  const emit = defineEmits<{ changed: []; close: [] }>()
  const loading = ref(false),
    loaded = ref(false)
  const candidates = ref<Candidate[]>([]),
    selected = ref<Candidate[]>([])
  const fields = ref<Record<string, string[]>>({}),
    version = ref(''),
    locale = ref('zh')
  const { run, busy } = useAdminAction(() => emit('changed'))
  /** 提交后关闭工具并刷新列表。 */
  function done() {
    emit('changed')
    emit('close')
  }
  /** 获取官方模型资料快照并初始化可同步字段。 */
  async function load() {
    loading.value = true
    loaded.value = false
    try {
      if (props.tool === 'sync') {
        const data = await request.get<{ source: { version: string }; candidates: Candidate[] }>({
          url: models + 'sync_upstream/preview',
          params: { locale: locale.value, source: 'official' }
        })
        version.value = data.source.version
        selected.value = []
        candidates.value = data.candidates.filter((item) =>
          ['create', 'update'].includes(item.kind)
        )
        fields.value = Object.fromEntries(
          candidates.value.map((item) => [
            item.model_name,
            (item.fields ?? []).map((field) => field.field)
          ])
        )
      }
      loaded.value = true
    } finally {
      loading.value = false
    }
  }
  onMounted(load)
  /** 提交明确选择的变更，避免空选项覆盖本地元数据。 */
  async function submit() {
    if (props.tool === 'sync') {
      const items = selected.value.filter(
        (item) => item.kind === 'create' || fields.value[item.model_name].length
      )
      if (!items.length) return ElMessage.warning('请选择要更新的字段')
      if (
        await run(
          () => syncMetadata(version.value, locale.value, items, fields.value),
          '同步 ' + items.length + ' 个模型的所选字段？'
        )
      )
        emit('close')
    }
  }
</script>
