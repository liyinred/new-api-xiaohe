<template>
  <div class="w-full">
    <ElSpace wrap class="mb-2">
      <ElButton @click="open">表格编辑</ElButton>
      <ElButton text @click="raw = !raw">{{ raw ? '收起 JSON' : '编辑 JSON' }}</ElButton>
      <ElText type="info">{{ summary }}</ElText>
    </ElSpace>
    <ElInput v-if="raw" v-model="model" type="textarea" :autosize="{ minRows: 3, maxRows: 10 }" />
    <ElDialog v-model="visible" append-to-body title="编辑配置" destroy-on-close>
      <ElTable :data="rows">
        <ElTableColumn v-for="(label, key) in columns" :key="key" :label="label">
          <template #default="{ row }"
            ><ElInput v-model="row[key]" :placeholder="label"
          /></template>
        </ElTableColumn>
        <ElTableColumn label="操作"
          ><template #default="{ $index }"
            ><ElButton link type="danger" @click="rows.splice($index, 1)">移除</ElButton></template
          ></ElTableColumn
        >
      </ElTable>
      <ElButton class="mt-3" @click="rows.push({})">新增一行</ElButton>
      <template #footer
        ><ElButton @click="visible = false">取消</ElButton
        ><ElButton type="primary" @click="apply">应用到表单</ElButton></template
      >
    </ElDialog>
  </div>
</template>
<script setup lang="ts">
  import { ElMessage } from 'element-plus'
  const props = defineProps<{ field: string; list: boolean }>()
  const model = defineModel<string>({ required: true })
  const raw = ref(false),
    visible = ref(false)
  const rows = ref<Record<string, string>[]>([])
  const templates: Record<string, Record<string, string>> = {
    PayMethods: { name: '名称', type: '类型', icon: '图标', min_topup: '最低充值' },
    CreemProducts: {
      name: '名称',
      productId: '商品 ID',
      price: '价格',
      quota: '额度',
      currency: '币种'
    },
    WaffoPayMethods: {
      name: '名称',
      icon: '图标',
      payMethodType: '支付类型',
      payMethodName: '支付方式'
    },
    'payment_setting.amount_options': { value: '金额' },
    'payment_setting.amount_discount': { key: '金额', value: '折扣系数' },
    AutoGroups: { value: '分组名称' },
    UserUsableGroups: { key: '分组', value: '描述' }
  }
  const columns = computed(
    () =>
      templates[props.field] || {
        key: '分组',
        value:
          props.field.includes('GroupGroup') || props.field.includes('special')
            ? '配置（JSON）'
            : '倍率'
      }
  )
  const summary = computed(() => {
    try {
      return Object.keys(JSON.parse(model.value)).length + ' 项'
    } catch {
      return '请检查 JSON 格式'
    }
  })
  /** 将列表或映射复制为可撤销的表格草稿，保留未知字段。 */
  function open() {
    try {
      const data = JSON.parse(model.value)
      if (!data || typeof data !== 'object' || Array.isArray(data) !== props.list)
        throw new SyntaxError()
      rows.value = Object.entries(data).map(([key, value]) => {
        if (props.list && value && typeof value === 'object')
          return { ...value } as Record<string, string>
        return { key, value: typeof value === 'string' ? value : JSON.stringify(value) }
      })
      visible.value = true
    } catch {
      raw.value = true
      ElMessage.warning('请先检查 JSON 格式')
    }
  }
  /** 校验数值、嵌套映射及重复项后生成后端所需的 JSON。 */
  function apply() {
    try {
      const seen = new Set<string>()
      const values = rows.value.map((row) => {
        if (props.list && props.field in templates && 'name' in columns.value) {
          if (!row.name) throw new Error('请填写名称')
          if (props.field === 'CreemProducts') {
            if (
              !row.productId ||
              !(Number(row.price) > 0) ||
              !(Number(row.quota) > 0) ||
              !['USD', 'EUR'].includes(row.currency)
            )
              throw new Error('请填写商品 ID、正数价格和额度，币种为 USD 或 EUR')
            return { ...row, price: Number(row.price), quota: Number(row.quota) }
          }
          if (props.field === 'PayMethods' && !row.type) throw new Error('请填写支付类型')
          return row
        }
        const key = (props.list ? row.value : row.key)?.trim()
        if (!key || seen.has(key)) throw new Error('请检查空白或重复项')
        seen.add(key)
        if (['UserUsableGroups', 'AutoGroups'].includes(props.field)) return row.value
        if (props.field === 'GroupGroupRatio' || props.field.includes('special'))
          return JSON.parse(row.value)
        const n = Number(row.value)
        if (!row.value || !Number.isFinite(n) || n < 0) throw new Error('请输入有效的非负数')
        return n
      })
      model.value = JSON.stringify(
        props.list
          ? values
          : Object.fromEntries(rows.value.map((row, i) => [row.key.trim(), values[i]])),
        null,
        2
      )
      visible.value = false
    } catch (error) {
      ElMessage.warning(error instanceof SyntaxError ? '请检查配置 JSON' : (error as Error).message)
    }
  }
</script>
