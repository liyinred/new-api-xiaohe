<template>
  <div>
    <AdminList ref="table" resource="user" :fields="fields" :filters="filters">
      <template #primary><ElButton type="primary" @click="open()">新增用户</ElButton></template>
      <template #username="{ row }"
        ><p class="font-medium">{{ row.username }}</p
        ><span class="text-xs text-g-500">{{ row.display_name }}</span></template
      >
      <template #role="{ row }"
        ><ElTag>{{ roles.find((role) => role.value === row.role)?.label }}</ElTag></template
      >
      <template #status="{ row }"
        ><ElTag :type="row.DeletedAt ? 'info' : row.status === 1 ? 'success' : 'danger'">{{
          row.DeletedAt ? '已删除' : row.status === 1 ? '启用' : '禁用'
        }}</ElTag></template
      >
      <template #quota="{ row }">{{ formatQuota(row.quota, status) }}</template>
      <template #used_quota="{ row }">{{ formatQuota(row.used_quota, status) }}</template>
      <template #actions="{ row }">
        <ElSpace wrap v-if="!row.DeletedAt && (root || row.role < 10)">
          <ElButton link type="primary" @click="open(row.id)">编辑</ElButton>
          <ElButton link type="primary" @click="adjust(row)">额度</ElButton>
          <ElDropdown trigger="click" :disabled="busy" @command="perform(row, $event)">
            <ElButton link>更多<ArtSvgIcon icon="ri:arrow-down-s-line" /></ElButton>
            <template #dropdown
              ><ElDropdownMenu>
                <ElDropdownItem command="bindings">账号绑定</ElDropdownItem>
                <ElDropdownItem command="reset_passkey">重置 Passkey</ElDropdownItem>
                <ElDropdownItem command="2fa">关闭双重验证</ElDropdownItem>
                <template v-if="row.role !== 100">
                  <ElDropdownItem :command="row.status === 1 ? 'disable' : 'enable'">{{
                    row.status === 1 ? '禁用' : '启用'
                  }}</ElDropdownItem>
                  <ElDropdownItem v-if="root" :command="row.role === 1 ? 'promote' : 'demote'">{{
                    row.role === 1 ? '设为管理员' : '设为普通用户'
                  }}</ElDropdownItem>
                  <ElDropdownItem divided command="delete"
                    ><span class="text-danger">删除</span></ElDropdownItem
                  >
                </template>
              </ElDropdownMenu></template
            >
          </ElDropdown>
        </ElSpace>
      </template>
    </AdminList>
    <UserDialog
      v-if="editing !== undefined"
      :id="editing"
      :groups="groups"
      @close="editing = undefined"
      @saved="saved"
    />
    <ElDialog v-model="quotaVisible" :title="'调整额度 · ' + target?.username" destroy-on-close>
      <ElForm label-width="auto">
        <ElFormItem label="调整方式"
          ><ElRadioGroup v-model="mode"
            ><ElRadioButton value="add">增加</ElRadioButton
            ><ElRadioButton value="subtract">扣减</ElRadioButton
            ><ElRadioButton value="override">设置余额</ElRadioButton></ElRadioGroup
          ></ElFormItem
        >
        <ElFormItem :label="'额度 ' + getQuotaDisplayPrefix(status)"
          ><ElInputNumber v-model="amount" :min="0"
        /></ElFormItem>
      </ElForm>
      <template #footer
        ><ElButton @click="quotaVisible = false">取消</ElButton
        ><ElButton type="primary" :loading="busy" @click="applyQuota">确认调整</ElButton></template
      >
    </ElDialog>
    <ElDialog v-model="bindingVisible" :title="'账号绑定 · ' + target?.username">
      <ElEmpty v-if="!bindings.length" description="暂无绑定" />
      <div
        v-for="binding in bindings"
        :key="binding.key"
        class="flex items-center justify-between py-2"
        ><span>{{ binding.label }}</span
        ><ElButton link type="danger" :disabled="busy" @click="unbind(binding.key)"
          >解除绑定</ElButton
        ></div
      >
    </ElDialog>
  </div>
</template>
<script setup lang="ts">
  import AdminList from '@/views/admin/AdminList.vue'
  import UserDialog from './modules/user-dialog.vue'
  import {
    actions,
    column,
    filter,
    options,
    sorting,
    statusOptions,
    useAdminAction
  } from '@/views/admin/shared'
  import { fetchAdminGroups } from '@/api/admin'
  import { manageUser, removeBinding, type ManagedUser, type UserAction } from '@/api/admin-users'
  import { fetchSystemStatus, type SystemStatus } from '@/api/auth'
  import { formatQuota, displayAmountToQuota, getQuotaDisplayPrefix } from '@/utils/quota'
  import request from '@/utils/http'
  import { ElMessage } from 'element-plus'
  const table = ref<InstanceType<typeof AdminList>>()
  const { root, run, busy } = useAdminAction(() => table.value?.refresh())
  const groups = ref<string[]>([])
  const status = ref<SystemStatus>()
  const target = ref<ManagedUser>()
  const editing = ref<number>()
  const quotaVisible = ref(false)
  const mode = ref('add')
  const amount = ref(0)
  const bindingVisible = ref(false)
  const bindings = ref<{ key: string | number; label: string }[]>([])
  const roles = [
    { value: 1, label: '普通用户' },
    { value: 10, label: '管理员' },
    { value: 100, label: '超级管理员' }
  ]
  const fields = [
    column('id', 'ID'),
    column('username', '用户', true),
    column('role', '角色', true),
    column('group', '分组'),
    column('status', '状态', true),
    column('quota', '剩余额度', true),
    column('used_quota', '已用额度', true),
    column('request_count', '请求次数'),
    column('email', '邮箱'),
    column('remark', '备注'),
    column('aff_count', '邀请人数'),
    actions
  ]
  const filters = computed(() => [
    filter('keyword', '用户'),
    filter('group', '分组', options(groups.value)),
    filter('role', '角色', roles),
    filter('status', '状态', [...statusOptions, { value: -1, label: '已删除' }]),
    ...sorting({
      id: 'ID',
      username: '用户名',
      quota: '剩余额度',
      group: '分组',
      created_at: '创建时间',
      last_login_at: '最近登录'
    })
  ])
  const labels: Record<UserAction, string> = {
    disable: '禁用',
    enable: '启用',
    delete: '永久删除，无法撤销',
    promote: '提升为管理员',
    demote: '降为普通用户',
    reset_passkey: '重置 Passkey',
    '2fa': '关闭双重验证'
  }
  onMounted(async () => {
    ;[groups.value, status.value] = await Promise.all([fetchAdminGroups(), fetchSystemStatus()])
  })
  /** 编号为零时创建新账号。 */
  function open(id = 0) {
    editing.value = id
  }
  /** 新增后跳到首页，编辑后保留当前页。 */
  function saved() {
    if (editing.value) table.value?.refresh()
    else table.value?.created()
    editing.value = undefined
  }
  /** 初始化指定用户的额度调整。 */
  function adjust(row: ManagedUser) {
    target.value = row
    mode.value = 'add'
    amount.value = 0
    quotaVisible.value = true
  }
  /** 按系统显示单位换算额度，通过原子增减接口提交。 */
  async function applyQuota() {
    if (!target.value || !status.value) return
    const value = displayAmountToQuota(amount.value, status.value)
    if (!Number.isSafeInteger(value) || value < 0 || (mode.value !== 'override' && !value))
      return ElMessage.warning('请输入有效额度')
    const params = { action: 'add_quota', id: target.value.id, value, mode: mode.value }
    if (
      await run(
        () => request.post({ url: '/api/user/manage', params }),
        '确认调整 ' + target.value.username + ' 的额度？'
      )
    )
      quotaVisible.value = false
  }
  /** 查询绑定明细或执行需安全验证的用户操作。 */
  async function perform(row: ManagedUser, action: UserAction | 'bindings') {
    if (action !== 'bindings') {
      await run(
        () => manageUser(row.id, action),
        '确认对 ' + row.username + ' 执行「' + labels[action] + '」？'
      )
      return
    }
    target.value = row
    const url = '/api/user/' + row.id
    const [user, oauth] = await Promise.all([
      request.get<Record<string, string>>({ url }),
      request.get<{ provider_id: number; provider_name: string }[]>({
        url: url + '/oauth/bindings'
      })
    ])
    const fields: Record<string, string> = {
      email: 'email',
      github: 'github_id',
      discord: 'discord_id',
      wechat: 'wechat_id',
      oidc: 'oidc_id',
      telegram: 'telegram_id',
      linuxdo: 'linux_do_id'
    }
    bindings.value = [
      ...Object.entries(fields)
        .filter(([, name]) => user[name])
        .map(([key, name]) => ({ key, label: key + ' · ' + user[name] })),
      ...(oauth ?? []).map((item) => ({
        key: item.provider_id,
        label: item.provider_name || 'OAuth ' + item.provider_id
      }))
    ]
    bindingVisible.value = true
  }
  /** 解除单个绑定后刷新用户列表。 */
  async function unbind(key: string | number) {
    const id = target.value?.id
    if (id && (await run(() => removeBinding(id, key), '确认解除此绑定？')))
      bindingVisible.value = false
  }
</script>
