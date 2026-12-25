import { ElDescriptions, ElDescriptionsItem, ElMessage, ElMessageBox } from 'element-plus'
import type { SearchFormItem } from '@/components/core/forms/art-search-bar/index.vue'
import type { ColumnOption } from '@/types/component'
import { useUserStore } from '@/store/modules/user'
import { tableConfig } from '@/utils/table/tableConfig'

export type Option = { label: string; value: string | number }

/** 生成与 ArtSearchBar 兼容的搜索框或下拉框。 */
export function filter(key: string, label: string, options?: Option[]): SearchFormItem {
  return {
    key,
    label,
    type: options ? 'select' : 'input',
    props: { clearable: true, options, filterable: !!options }
  }
}

/** 保留选项原值，便于直接提交给后端。 */
export function options(values: string[]): Option[] {
  return values.map((value) => ({ label: value, value }))
}

/** 为可排序字段保留接口参数，并显示其中文含义。 */
export function sorting(fields: Record<string, string>) {
  return [
    filter(
      'sort_by',
      '排序字段',
      Object.entries(fields).map(([value, label]) => ({ value, label }))
    ),
    filter('sort_order', '顺序', [
      { value: 'asc', label: '升序' },
      { value: 'desc', label: '降序' }
    ])
  ]
}

/** 将表格字段映射为可调整的 ArtTable 列。 */
export function column(prop: string, label: string, useSlot = false): ColumnOption {
  const { widths } = tableConfig
  const minWidth = ['username', 'name', 'model_name', 'deployment_name'].includes(prop)
    ? widths.name
    : ['id', 'role', 'priority', 'weight', 'status'].includes(prop)
      ? widths.status
      : widths.quota
  return { prop, label, useSlot, minWidth, showOverflowTooltip: !useSlot }
}

export const actions = {
  ...column('actions', '操作', true),
  width: tableConfig.widths.actions,
  fixed: 'right' as const
}
export const statusOptions = [
  { label: '启用', value: 1 },
  { label: '禁用', value: 2 }
]

/** 对编辑和批量操作统一加锁，操作成功后刷新当前列表。 */
export function useAdminAction(refresh: () => void) {
  const busy = ref(false)
  const root = computed(() => useUserStore().info.roles?.includes('R_SUPER') === true)
  /** 确认后执行写入，取消时保持表单和列表不变。 */
  async function run(task: () => Promise<unknown>, confirmation?: string) {
    if (busy.value) return
    busy.value = true
    try {
      if (confirmation)
        await ElMessageBox.confirm(confirmation, '确认操作', {
          type: 'warning',
          distinguishCancelAndClose: true
        })
      await task()
      ElMessage.success('操作成功')
      refresh()
      return true
    } catch (error) {
      if (error instanceof SyntaxError) ElMessage.error('JSON 格式不正确，请检查后重试')
      else if (error instanceof DOMException) ElMessage.warning('浏览器未完成安全验证')
      return false
    } finally {
      busy.value = false
    }
  }
  return { busy, root, run }
}

/** 将接口返回的逗号分隔值还原成多选项。 */
export function splitValues(value?: string) {
  return (
    value
      ?.split(',')
      .map((item) => item.trim())
      .filter(Boolean) ?? []
  )
}

/** 用全局弹窗展示接口结果，正文统一由弹窗容器滚动。 */
export function showResult(title: string, data: unknown) {
  const labels: Record<string, string> = {
    success: '成功',
    message: '信息',
    time: '耗时（秒）',
    balance: '余额',
    currency: '货币',
    data: '数据',
    models: '模型',
    name: '名称',
    group: '分组',
    tag: '标签',
    priority: '优先级',
    weight: '权重',
    base_url: '代理地址',
    test_model: '测试模型',
    remark: '备注',
    response_time: '响应时间（毫秒）',
    model_name: '模型',
    description: '描述',
    tags: '标签',
    enable_groups: '可用分组',
    supported_endpoints: '端点',
    matched_models: '匹配模型',
    configured_channel_count: '渠道数',
    bound_channels: '绑定渠道',
    status: '状态',
    icon: '图标'
  }
  /** 只渲染文本，复杂响应保留字段结构。 */
  function content(value: unknown) {
    return h(
      'span',
      { class: 'whitespace-pre-wrap break-all' },
      typeof value === 'string' ? value : JSON.stringify(value ?? '—', null, 2)
    )
  }
  const body =
    data && typeof data === 'object' && !Array.isArray(data)
      ? h(ElDescriptions, { column: 1, border: true }, () =>
          Object.entries(data)
            .filter(([, v]) => v != null && v !== '')
            .map(([key, value]) =>
              h(ElDescriptionsItem, { label: labels[key] || key }, () => content(value))
            )
        )
      : content(data ?? '已完成')
  return ElMessageBox.alert(body, title).catch(() => undefined)
}
