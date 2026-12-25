<template>
  <ElDialog :model-value="true" :title="'多密钥管理 · ' + channel.name" @close="emit('close')">
    <ElSpace wrap
      ><ElButton :disabled="busy" @click="change('enable_all_keys')">全部启用</ElButton
      ><ElButton :disabled="busy" @click="change('disable_all_keys')">全部禁用</ElButton
      ><ElButton
        v-if="sensitive"
        type="danger"
        plain
        :disabled="busy"
        @click="change('delete_disabled_keys')"
        >删除禁用密钥</ElButton
      ></ElSpace
    >
    <ElTable :data="keys" v-loading="busy"
      ><ElTableColumn prop="key_preview" label="密钥" /><ElTableColumn label="状态"
        ><template #default="{ row }">{{
          row.status === 1 ? '启用' : row.reason || '禁用'
        }}</template></ElTableColumn
      ><ElTableColumn label="操作"
        ><template #default="{ row }"
          ><ElButton
            link
            type="primary"
            @click="change(row.status === 1 ? 'disable_key' : 'enable_key', row.index)"
            >{{ row.status === 1 ? '禁用' : '启用' }}</ElButton
          ><ElButton v-if="sensitive" type="danger" link @click="change('delete_key', row.index)"
            >删除</ElButton
          ></template
        ></ElTableColumn
      ></ElTable
    >
    <ElPagination
      v-model:current-page="page"
      :total="total"
      layout="prev,pager,next"
      @current-change="load"
    />
  </ElDialog>
</template>
<script setup lang="ts">
  import { manageKeys, type Channel, type KeyStatus } from '@/api/admin-channels'
  import { useAdminAction } from '../shared'
  const props = defineProps<{ channel: Channel; sensitive: boolean }>()
  const emit = defineEmits<{ close: []; changed: [] }>()
  const page = ref(1),
    total = ref(0),
    keys = ref<KeyStatus[]>([])
  const { busy, run } = useAdminAction(() => emit('changed'))
  /** 分页读取掩码密钥。 */
  async function load() {
    const result = await manageKeys(props.channel.id, 'get_key_status', page.value)
    keys.value = result.keys
    total.value = result.total
  }
  onMounted(load)
  /** 修改后重新获取索引，避免删除导致密钥编号偏移。 */
  async function change(action: string, index?: number) {
    if (
      await run(() => manageKeys(props.channel.id, action, page.value, index), '确认修改所选密钥？')
    ) {
      page.value = 1
      await load()
    }
  }
</script>
