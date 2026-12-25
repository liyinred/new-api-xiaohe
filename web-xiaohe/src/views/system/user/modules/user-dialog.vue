<template>
  <ElDialog :model-value="true" :title="id ? '编辑用户' : '新增用户'" @close="emit('close')">
    <ElForm v-loading="loading" label-width="auto" :model="form" @submit.prevent="submit">
      <ElFormItem label="用户名" required
        ><ElInput v-model.trim="form.username" maxlength="20"
      /></ElFormItem>
      <ElFormItem label="显示名称"><ElInput v-model.trim="form.display_name" /></ElFormItem>
      <ElFormItem label="密码" :required="!id"
        ><ElInput
          v-model="form.password"
          type="password"
          autocomplete="new-password"
          show-password
          :placeholder="id ? '留空保持原密码' : '请输入登录密码'"
      /></ElFormItem>
      <template v-if="id">
        <ElFormItem label="用户分组"
          ><ElSelect v-model="form.group" filterable
            ><ElOption v-for="name in groups" :key="name" :value="name" /></ElSelect
        ></ElFormItem>
        <ElFormItem label="备注"><ElInput v-model="form.remark" type="textarea" /></ElFormItem>
      </template>
      <ElFormItem v-else-if="root" label="角色"
        ><ElRadioGroup v-model="form.role"
          ><ElRadio :value="1">普通用户</ElRadio><ElRadio :value="10">管理员</ElRadio></ElRadioGroup
        ></ElFormItem
      >
      <template v-if="form.role === 10 && root">
        <ElFormItem
          v-for="item in catalog?.resources"
          :key="item.resource"
          :label="resources[item.resource] || item.label_key"
        >
          <ElCheckbox
            v-for="option in item.actions"
            :key="option.action"
            v-model="grants[item.resource][option.action]"
            @change="changed = true"
            >{{ permissions[option.action] || option.label_key }}</ElCheckbox
          >
        </ElFormItem>
      </template>
    </ElForm>
    <template #footer
      ><ElButton @click="emit('close')">取消</ElButton
      ><ElButton type="primary" :loading="busy" :disabled="loading" @click="submit"
        >保存</ElButton
      ></template
    >
  </ElDialog>
</template>
<script setup lang="ts">
  import { saveUser, type Catalog, type ManagedUser } from '@/api/admin-users'
  import { useAdminAction } from '@/views/admin/shared'
  import type { Grants } from '@/api/admin'
  import request from '@/utils/http'
  import { ElMessage } from 'element-plus'
  const props = defineProps<{ id: number; groups: string[] }>()
  const emit = defineEmits<{ close: []; saved: [] }>()
  const { root, busy, run } = useAdminAction(() => emit('saved'))
  const form = ref<ManagedUser>({
    id: 0,
    username: '',
    display_name: '',
    group: 'default',
    role: 1
  })
  const catalog = ref<Catalog>()
  const resources: Record<string, string> = {
    channel: '渠道管理',
    audit: '审计日志',
    task_plugin: '任务插件'
  }
  const permissions: Record<string, string> = {
    read: '查看',
    operate: '执行操作',
    write: '编辑路由',
    sensitive_write: '编辑敏感配置',
    secret_view: '查看敏感信息',
    bind: '绑定插件'
  }
  const grants = ref<Grants>({})
  const changed = ref(false)
  const loading = ref(true)
  /** 根据服务端权限目录初始化管理员权限，不覆盖未编辑的授权。 */
  async function initialize() {
    try {
      if (props.id)
        form.value = {
          ...(await request.get<ManagedUser>({ url: '/api/user/' + props.id })),
          password: ''
        }
      if (root.value && (!props.id || form.value.role === 10)) {
        const data = await request.get<Catalog>({ url: '/api/authz/catalog' })
        const source =
          form.value.admin_permissions ??
          data.roles.find((role) => role.key === 'admin')?.grants ??
          {}
        for (const item of data.resources)
          grants.value[item.resource] = { ...source[item.resource] }
        catalog.value = data
      }
    } catch {
      emit('close')
    } finally {
      loading.value = false
    }
  }
  onMounted(initialize)
  /** 校验账号必填字段并提交。 */
  async function submit() {
    if (loading.value) return
    if (!form.value.username || (!props.id && !form.value.password))
      return ElMessage.warning('请填写用户名和密码')
    await run(() => saveUser({ ...form.value, admin_permissions: grants.value }, changed.value))
  }
</script>
