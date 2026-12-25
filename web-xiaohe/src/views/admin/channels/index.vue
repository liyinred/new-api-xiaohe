<template>
  <div>
    <AdminList
      v-if="access.read"
      ref="table"
      resource="channel"
      :fields="fields"
      :filters="filters"
    >
      <template #toolbar="{ selected }">
        <ElDropdown trigger="click" :disabled="busy" @command="batch($event, selected)">
          <ElButton
            >批量操作（{{ selected.length }}）<ArtSvgIcon icon="ri:arrow-down-s-line"
          /></ElButton>
          <template #dropdown
            ><ElDropdownMenu>
              <template v-if="access.operate">
                <ElDropdownItem command="enable" :disabled="!selected.length"
                  >启用所选</ElDropdownItem
                >
                <ElDropdownItem command="disable" :disabled="!selected.length"
                  >禁用所选</ElDropdownItem
                >
                <ElDropdownItem command="test">测试全部渠道</ElDropdownItem>
                <ElDropdownItem command="update_balance">更新全部余额</ElDropdownItem>
                <ElDropdownItem command="upstream_updates/detect_all"
                  >检测全部上游更新</ElDropdownItem
                >
                <ElDropdownItem command="fix">修复渠道能力</ElDropdownItem>
              </template>
              <template v-if="access.write">
                <ElDropdownItem command="tag" :disabled="!selected.length"
                  >设置所选标签</ElDropdownItem
                >
                <ElDropdownItem command="upstream_updates/apply_all"
                  >应用全部上游更新</ElDropdownItem
                >
              </template>
              <template v-if="access.sensitive_write">
                <ElDropdownItem divided command="batch" :disabled="!selected.length"
                  >删除所选</ElDropdownItem
                >
                <ElDropdownItem command="disabled">删除全部禁用渠道</ElDropdownItem>
              </template>
            </ElDropdownMenu></template
          ></ElDropdown
        >
      </template>
      <template #primary
        ><ElButton v-if="access.sensitive_write" type="primary" @click="editing = 0"
          >新增渠道</ElButton
        ></template
      >
      <template #name="{ row }"
        ><p class="font-medium">{{ row.name }}</p
        ><span class="text-xs text-g-500">{{ channelTypes[row.type] || row.type }}</span></template
      >
      <template #status="{ row }"
        ><ElSwitch
          :disabled="!access.operate || busy"
          :model-value="row.status === 1"
          @change="toggle(row)"
        /><ElTag v-if="row.status === 3" type="warning">自动禁用</ElTag></template
      >
      <template #response_time="{ row }">{{
        row.response_time ? row.response_time + ' ms' : '—'
      }}</template>
      <template #balance="{ row }"
        ><ElButton link :disabled="!access.operate" @click="inspect(row, 'balance')">{{
          row.balance ?? '—'
        }}</ElButton></template
      >
      <template #actions="{ row }"
        ><ElSpace wrap>
          <ElButton v-if="access.write" link type="primary" @click="editing = row.id"
            >编辑</ElButton
          >
          <ElButton v-if="access.operate" link type="primary" @click="inspect(row, 'test')"
            >测试</ElButton
          >
          <ElDropdown trigger="click" @command="inspect(row, $event)"
            ><ElButton link>更多</ElButton>
            <template #dropdown
              ><ElDropdownMenu>
                <ElDropdownItem command="detail">渠道详情</ElDropdownItem>
                <ElDropdownItem v-if="access.write" command="priority">调整优先顺序</ElDropdownItem>
                <template v-if="row.tag && access.operate">
                  <ElDropdownItem command="tag/enabled">启用同标签渠道</ElDropdownItem>
                  <ElDropdownItem command="tag/disabled">禁用同标签渠道</ElDropdownItem>
                </template>
                <template v-if="row.type === 4 && access.sensitive_write">
                  <ElDropdownItem command="ollama/version">Ollama 版本</ElDropdownItem>
                  <ElDropdownItem command="ollama/pull">拉取 Ollama 模型</ElDropdownItem>
                  <ElDropdownItem command="ollama/delete">删除 Ollama 模型</ElDropdownItem>
                </template>
                <ElDropdownItem v-if="row.type === 57 && access.operate" command="codex/reset"
                  >重置 Codex 用量</ElDropdownItem
                >
                <ElDropdownItem v-if="access.operate" command="balance">查询余额</ElDropdownItem>
                <ElDropdownItem v-if="access.operate" command="detect">检测上游模型</ElDropdownItem>
                <ElDropdownItem
                  v-if="access.operate && row.channel_info?.is_multi_key"
                  command="keys"
                  >多密钥管理</ElDropdownItem
                >
                <ElDropdownItem v-if="root" command="secret">查看密钥</ElDropdownItem>
                <ElDropdownItem v-if="row.type === 57" command="codex/usage"
                  >Codex 用量</ElDropdownItem
                >
                <ElDropdownItem
                  v-if="row.type === 57 && access.sensitive_write"
                  command="codex/refresh"
                  >刷新 Codex 凭证</ElDropdownItem
                >
                <ElDropdownItem
                  v-if="[62, 63].includes(row.type)"
                  :command="row.type === 62 ? 'vllm/status' : 'sglang/status'"
                  >推理服务状态</ElDropdownItem
                >
                <ElDropdownItem v-if="row.type === 61 && access.sensitive_write" command="login"
                  >插件登录</ElDropdownItem
                >
                <ElDropdownItem v-if="access.sensitive_write" command="copy"
                  >复制渠道</ElDropdownItem
                >
                <ElDropdownItem v-if="access.sensitive_write" divided command="delete"
                  >删除渠道</ElDropdownItem
                >
              </ElDropdownMenu></template
            ></ElDropdown
          >
        </ElSpace></template
      >
    </AdminList>
    <ElResult v-else-if="ready" icon="warning" title="没有渠道查看权限" />
    <ChannelEditor
      v-if="editing !== undefined"
      :id="editing"
      :operate="!!access.operate"
      :sensitive="!!access.sensitive_write"
      :group-options="groups"
      @close="editing = undefined"
      @saved="saved"
    />
    <ChannelKeys
      v-if="keys"
      :channel="keys"
      :sensitive="!!access.sensitive_write"
      @close="keys = undefined"
      @changed="table?.refresh()"
    />
    <PluginLogin
      v-if="plugin"
      :channel="plugin"
      @close="plugin = undefined"
      @changed="table?.refresh()"
    />
    <ElDialog v-model="testing" :title="'测试渠道 · ' + current?.name">
      <ElForm label-width="auto">
        <ElFormItem label="模型"
          ><ElSelect
            v-model="test.model"
            clearable
            filterable
            allow-create
            placeholder="默认测试模型"
            ><ElOption
              v-for="name in splitValues(current?.models)"
              :key="name"
              :value="name" /></ElSelect
        ></ElFormItem>
        <ElFormItem label="端点"
          ><ElSelect
            v-model="test.endpoint_type"
            allow-create
            filterable
            clearable
            placeholder="自动判断"
            ><ElOption v-for="name in endpoints" :key="name" :value="name" /></ElSelect
        ></ElFormItem>
        <ElFormItem label="流式请求"><ElSwitch v-model="test.stream" /></ElFormItem>
      </ElForm>
      <template #footer
        ><ElButton type="primary" :loading="busy" @click="testChannel">开始测试</ElButton></template
      >
    </ElDialog>
    <ElDialog v-model="syncing" :title="'上游变更 · ' + current?.name">
      <ElForm label-position="top"
        ><ElFormItem label="新增模型"
          ><ElCheckboxGroup v-model="change.add_models"
            ><ElCheckbox v-for="name in diff.add_models" :key="name" :value="name">{{
              name
            }}</ElCheckbox></ElCheckboxGroup
          ></ElFormItem
        >
        <ElFormItem label="移除模型"
          ><ElCheckboxGroup v-model="change.remove_models"
            ><ElCheckbox v-for="name in diff.remove_models" :key="name" :value="name">{{
              name
            }}</ElCheckbox></ElCheckboxGroup
          ></ElFormItem
        ></ElForm
      >
      <ElEmpty
        v-if="!diff.add_models.length && !diff.remove_models.length"
        description="没有待应用的变更"
      />
      <template #footer
        ><ElButton
          v-if="access.write"
          type="primary"
          :loading="busy"
          :disabled="!change.add_models.length && !change.remove_models.length"
          @click="apply"
          >应用所选变更</ElButton
        ></template
      >
    </ElDialog>
  </div>
</template>
<script setup lang="ts">
  import AdminList from '../AdminList.vue'
  import ChannelEditor from './ChannelEditor.vue'
  import ChannelKeys from './ChannelKeys.vue'
  import PluginLogin from './PluginLogin.vue'
  import { finishPluginLogin } from './plugin'
  import {
    actions,
    column,
    filter,
    options,
    sorting,
    showResult,
    splitValues,
    useAdminAction
  } from '../shared'
  import { fetchAdminGroups, proofHeaders } from '@/api/admin'
  import { fetchUserProfile } from '@/api/profile'
  import { base, channelTypes, type Channel } from '@/api/admin-channels'
  import request from '@/utils/http'
  import { ElMessageBox } from 'element-plus'
  const table = ref<InstanceType<typeof AdminList>>()
  const { root, run, busy } = useAdminAction(() => table.value?.refresh())
  const groups = ref<string[]>([])
  const access = ref<Record<string, boolean>>({})
  const ready = ref(false)
  const editing = ref<number>()
  const keys = ref<Channel>(),
    current = ref<Channel>(),
    plugin = ref<Channel>()
  const testing = ref(false),
    syncing = ref(false)
  const test = reactive({ model: '', endpoint_type: '', stream: false })
  const endpoints = [
    'openai',
    'openai-response',
    'openai-response-compact',
    'anthropic',
    'gemini',
    'embeddings',
    'jina-rerank',
    'image-generation'
  ]
  const diff = ref<{ add_models: string[]; remove_models: string[] }>({
    add_models: [],
    remove_models: []
  })
  const change = reactive<{ add_models: string[]; remove_models: string[] }>({
    add_models: [],
    remove_models: []
  })
  const fields = [
    { type: 'selection' as const },
    column('id', 'ID'),
    column('name', '渠道', true),
    column('tag', '标签'),
    column('group', '分组'),
    column('models', '模型'),
    column('status', '状态', true),
    column('priority', '优先级'),
    column('weight', '权重'),
    column('response_time', '响应时间', true),
    column('balance', '余额', true),
    column('remark', '备注'),
    actions
  ]
  const filters = computed(() => [
    filter('keyword', '渠道'),
    filter('model', '模型'),
    filter('group', '分组', options(groups.value)),
    filter(
      'type',
      '类型',
      Object.entries(channelTypes).map(([value, label]) => ({ value, label }))
    ),
    filter('status', '状态', [
      { value: 1, label: '启用' },
      { value: 0, label: '禁用' }
    ]),
    filter('tag_mode', '标签模式', [{ value: 'true', label: '按标签分组' }]),
    ...sorting({
      priority: '优先级',
      id: 'ID',
      name: '名称',
      response_time: '响应时间',
      balance: '余额',
      test_time: '测试时间'
    })
  ])
  /** 在首次加载渠道前读取当前用户的细粒度操作权限。 */
  async function initialize() {
    const profile = await fetchUserProfile()
    access.value =
      profile.role === 100
        ? { read: true, operate: true, write: true, sensitive_write: true }
        : (profile.permissions?.admin_permissions?.channel ?? {})
    ready.value = true
    if (access.value.read) {
      await finishPluginLogin()
      groups.value = await fetchAdminGroups()
    }
  }
  onMounted(initialize)
  /** 新增后回到列表首页。 */
  function saved() {
    if (editing.value) table.value?.refresh()
    else table.value?.created()
    editing.value = undefined
  }
  /** 通过独立状态接口启停渠道。 */
  function toggle(row: Channel) {
    return run(
      () =>
        request.post({
          url: base + row.id + '/status',
          params: { status: row.status === 1 ? 2 : 1 }
        }),
      '确认' + (row.status === 1 ? '禁用' : '启用') + '渠道 ' + row.name + '？'
    )
  }
  /** 查询渠道运行信息或打开对应的管理对话框。 */
  async function inspect(row: Channel, action: string) {
    const id = row.id
    current.value = row
    switch (action) {
      case 'keys':
        keys.value = row
        return
      case 'login':
        plugin.value = row
        return
      case 'detail':
        return showResult(row.name, {
          id,
          name: row.name,
          group: row.group,
          tag: row.tag,
          models: splitValues(row.models).join('、'),
          priority: row.priority,
          weight: row.weight,
          base_url: row.base_url,
          test_model: row.test_model,
          remark: row.remark
        })
      case 'priority':
        return reorder(row)
      case 'tag/enabled':
      case 'tag/disabled':
        return run(
          () => request.post({ url: base + action, params: { tag: row.tag } }),
          '确认' +
            (action === 'tag/enabled' ? '启用' : '禁用') +
            '标签「' +
            row.tag +
            '」下的所有渠道？'
        )
      case 'ollama/version':
        return showResult('Ollama 版本', await request.get({ url: base + action + '/' + id }))
      case 'ollama/pull':
      case 'ollama/delete': {
        const input = await ElMessageBox.prompt('模型名称', row.name, { inputPattern: /\S/ }).catch(
          () => null
        )
        if (!input) return
        const pull = action === 'ollama/pull'
        const data = { channel_id: id, model_name: input.value.trim() }
        return run(
          () => request.request({ url: base + action, method: pull ? 'POST' : 'DELETE', data }),
          pull ? undefined : '确认从 Ollama 删除 ' + data.model_name + '？'
        )
      }
      case 'codex/reset': {
        const credits = await request.get({ url: base + id + '/codex/usage/reset-credits' })
        return run(
          () => request.post({ url: base + id + '/codex/usage/reset', data: {} }),
          '可用重置额度 ' + JSON.stringify(credits) + '，确认重置用量？'
        )
      }
      case 'test':
        Object.assign(test, { model: row.test_model || '', endpoint_type: '', stream: false })
        testing.value = true
        return
      case 'delete':
        return run(() => request.del({ url: base + id }), '确认删除渠道 ' + row.name + '？')
      case 'copy':
        return run(() => request.post({ url: base + 'copy/' + id }), '复制渠道 ' + row.name + '？')
      case 'secret': {
        const headers = await proofHeaders('channel.key.read', { channel_id: id })
        const secret = await request.post<{ key: string }>({ url: base + id + '/key', headers })
        return showResult('渠道密钥', secret.key)
      }
      case 'balance': {
        const info = await request.get({
          url: base + 'update_balance/' + id,
          returnFullResponseData: true
        })
        table.value?.refresh()
        return showResult('渠道余额', info)
      }
      case 'detect': {
        const data = await request.post<typeof diff.value>({
          url: base + 'upstream_updates/detect',
          params: { id }
        })
        diff.value = { add_models: data.add_models ?? [], remove_models: data.remove_models ?? [] }
        change.add_models = [...diff.value.add_models]
        change.remove_models = []
        syncing.value = true
        return
      }
      case 'codex/refresh':
        return run(() => request.post({ url: base + id + '/codex/refresh' }), '刷新凭证？')
      default:
        return showResult(row.name, await request.get({ url: base + id + '/' + action }))
    }
  }
  /** 按服务端优先级快照预览变更，确认后使用同一版本提交。 */
  async function reorder(channel: Channel) {
    const input = await ElMessageBox.prompt(
      '输入目标渠道 ID，当前渠道将排在该渠道之前',
      '调整优先顺序',
      { inputPattern: /^[1-9]\d*$/ }
    ).catch(() => null)
    if (!input) return
    await run(async () => {
      const { revision } = await request.get<{ revision: string }>({ url: base + 'priority/order' })
      const params = {
        id: channel.id,
        target_id: Number(input.value),
        revision,
        position: 'before'
      }
      const url = base + 'priority/reorder'
      const preview = await request.post<{ changes: { id: number; priority: number }[] }>({
        url,
        params: { ...params, preview: true }
      })
      await ElMessageBox.confirm(
        '调整 ' +
          (preview.changes?.length ?? 0) +
          ' 个渠道的优先级，确认移动 ' +
          channel.name +
          '？',
        '确认调整'
      )
      await request.post({ url, params })
    })
  }
  /** 只同步管理员勾选的新增和移除项。 */
  async function apply() {
    if (
      await run(
        () =>
          request.post({
            url: base + 'upstream_updates/apply',
            params: { id: current.value?.id, ...change }
          }),
        '确认应用所选模型变更？'
      )
    )
      syncing.value = false
  }
  /** 向指定模型和端点发起测试，返回耗时或接口提示。 */
  async function testChannel() {
    if (busy.value) return
    busy.value = true
    try {
      const result = await request.get({
        url: base + 'test/' + current.value?.id,
        params: test,
        returnFullResponseData: true
      })
      table.value?.refresh()
      await showResult('测试结果', result)
    } finally {
      busy.value = false
    }
  }
  /** 区分全站操作和所选行操作，避免空选择误触全量任务。 */
  async function batch(action: string, rows: { id: number }[]) {
    const ids = rows.map((row) => row.id)
    if (['enable', 'disable', 'tag', 'batch'].includes(action) && !ids.length) return
    if (action === 'tag') {
      const result = await ElMessageBox.prompt('留空可清除所选渠道标签', '设置标签').catch(
        () => null
      )
      if (result)
        await run(() =>
          request.post({ url: base + 'batch/tag', params: { ids, tag: result.value || '' } })
        )
      return
    }
    if (action === 'enable' || action === 'disable')
      return run(
        () =>
          request.post({
            url: base + 'status/batch',
            params: { ids, status: action === 'enable' ? 1 : 2 }
          }),
        '确认' + (action === 'enable' ? '启用' : '禁用') + '所选 ' + ids.length + ' 个渠道？'
      )
    const labels: Record<string, string> = {
      batch: '删除所选 ' + ids.length + ' 个渠道',
      disabled: '删除全部禁用渠道',
      test: '测试全部渠道',
      update_balance: '更新全部余额',
      fix: '修复渠道能力',
      'upstream_updates/detect_all': '检测全部模型更新',
      'upstream_updates/apply_all': '应用全部模型变更'
    }
    await run(
      async () => {
        const result = await request.request({
          url: base + action,
          method:
            action === 'disabled'
              ? 'DELETE'
              : ['test', 'update_balance'].includes(action)
                ? 'GET'
                : 'POST',
          data: action === 'batch' ? { ids } : undefined,
          returnFullResponseData: true
        })
        await showResult(labels[action], result)
      },
      '确认' + labels[action] + '？'
    )
  }
</script>
