<template>
  <ElSpace wrap class="mb-4">
    <ElButton :loading="loading" @click="catalog">查询已保存商户的商品</ElButton>
    <ElButton :loading="loading" @click="pair">创建店铺和商品</ElButton>
    <ElCascader
      v-if="options.length"
      :options="options"
      placeholder="选择店铺与商品"
      @change="select"
    />
  </ElSpace>
</template>
<script setup lang="ts">
  import { ElMessageBox, ElMessage, type CascaderOption } from 'element-plus'
  import { listStores, createPair } from './pancake'
  import type { Values } from './sections'
  const props = defineProps<{ draft: Values }>()
  const loading = ref(false)
  const options = ref<CascaderOption[]>([])
  /** 查询远端目录并按店铺组织商品选项。 */
  async function catalog() {
    loading.value = true
    try {
      const result = await listStores()
      options.value = (result.stores ?? []).map((store) => ({
        label: store.name,
        value: store.id,
        children: (store.onetimeProducts ?? []).map((item) => ({
          label: item.name,
          value: item.id
        }))
      }))
      if (!options.value.length) ElMessage.info('当前商户暂无店铺')
    } finally {
      loading.value = false
    }
  }
  /** 将选中的店铺与商品回填到待保存的设置中。 */
  function select(value: unknown) {
    if (!Array.isArray(value)) return
    Object.assign(props.draft, { WaffoPancakeStoreID: value[0], WaffoPancakeProductID: value[1] })
  }
  /** 用户确认后创建远端资源，绑定关系仍需手动保存。 */
  async function pair() {
    if (
      !(await ElMessageBox.confirm(
        '将在 Waffo Pancake 实际创建店铺和商品，创建后需保存设置才能绑定。',
        '创建远端资源',
        { type: 'warning' }
      ).catch(() => false))
    )
      return
    loading.value = true
    try {
      const result = await createPair(props.draft)
      select([result.store_id, result.product_id])
    } finally {
      loading.value = false
    }
  }
</script>
