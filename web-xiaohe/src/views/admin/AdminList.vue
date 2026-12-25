<template>
  <div class="art-full-height">
    <ArtSearchBar
      v-show="showSearch"
      v-model="form"
      :items="filters"
      :button-left-limit="0"
      @search="search"
      @reset="resetSearchParams"
    />
    <ElCard class="art-table-card" :class="{ 'mt-3': showSearch }" shadow="never">
      <div v-if="$slots.header" id="art-table-header" class="flex justify-end">
        <slot name="header" />
      </div>
      <ArtTableHeader
        v-else
        v-model:columns="columnChecks"
        v-model:show-search-bar="showSearch"
        :loading="loading"
        @refresh="refreshData"
      >
        <template #left
          ><ElSpace wrap><slot name="toolbar" :selected="selected" /></ElSpace
        ></template>
        <template #right><slot name="primary" /></template>
      </ArtTableHeader>
      <ArtTable
        :data="data"
        :columns="columns"
        :pagination="pagination"
        :loading="loading"
        @selection-change="selected = $event"
        @pagination:size-change="handleSizeChange"
        @pagination:current-change="handleCurrentChange"
      >
        <template v-for="field in slots" :key="field" #[field]="scope"
          ><slot :name="field" v-bind="scope"
        /></template>
      </ArtTable>
    </ElCard>
  </div>
</template>
<script setup lang="ts">
  import { useTable } from '@/hooks/core/useTable'
  import { fetchAdminList, type Filters, type Resource } from '@/api/admin'
  import type { ColumnOption } from '@/types/component'
  import type { SearchFormItem } from '@/components/core/forms/art-search-bar/index.vue'

  const props = defineProps<{
    resource: Resource
    fields: ColumnOption[]
    filters: SearchFormItem[]
    defaults?: Filters
  }>()
  const form = ref<Filters>({})
  const showSearch = ref(true)
  const selected = ref<{ id: number }[]>([])
  const slots = computed(() =>
    props.fields.filter((field) => field.useSlot).map((field) => String(field.prop))
  )

  /** 沿用框架分页、刷新与列控制逻辑，固定参数不受重置筛选影响。 */
  function list(params: Filters) {
    return fetchAdminList<Record<string, unknown>>(props.resource, { ...props.defaults, ...params })
  }
  const {
    columnChecks,
    columns,
    data,
    loading,
    pagination,
    handleCurrentChange,
    handleSizeChange,
    refreshData,
    refreshRemove,
    refreshCreate,
    getData,
    replaceSearchParams,
    resetSearchParams
  } = useTable({
    core: { apiFn: list, apiParams: { ...form.value }, columnsFactory: () => props.fields },
    hooks: {
      onSuccess: () => {
        selected.value = []
      }
    }
  })
  /** 替换筛选项并重新从第一页加载。 */
  function search(params: Filters) {
    replaceSearchParams(params)
    getData()
  }
  defineExpose({ refresh: refreshData, removed: refreshRemove, created: refreshCreate, search })
</script>
