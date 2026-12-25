import request from '@/utils/http'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  requestPasswordSecurityProof,
  type SecurityProof,
  type AccountSecurityScope
} from './profile'

type Context = Record<string, string | number>
interface Methods {
  methods: { method: string; available: boolean }[]
  password_encryption_enabled: boolean
}

/** 通过浏览器 WebAuthn API 完成与当前管理操作绑定的验证。 */
async function passkeyProof(scope: string, context: Context) {
  const url = '/api/user/passkey/verify/'
  const api = window.PublicKeyCredential as typeof PublicKeyCredential & {
    parseRequestOptionsFromJSON?: (value: unknown) => PublicKeyCredentialRequestOptions
  }
  if (!api?.parseRequestOptionsFromJSON) {
    ElMessage.warning('当前浏览器不支持 Passkey JSON 接口，请使用支持通行密钥的浏览器')
    throw new Error('Passkey 不可用')
  }
  const flow = await request.post<{ options: { publicKey: unknown }; flow_token: string }>({
    url: url + 'begin',
    params: { scope, context }
  })
  const publicKey = api.parseRequestOptionsFromJSON(flow.options.publicKey)
  const credential = await navigator.credentials.get({ publicKey })
  if (!credential) throw new Error('未获得 Passkey 凭证')
  return request.post<SecurityProof>({
    url: url + 'finish',
    params: { flow_token: flow.flow_token, credential }
  })
}

/** 按服务端 password-v2 协议加密管理员验证密码。 */
async function encryptedPassword(password: string) {
  const { kid, public_key } = await request.get<{ kid: string; public_key: string }>({
    url: '/api/user/login/encryption-key'
  })
  const pem = public_key.replace(/-----[^-]+-----|\s/g, '')
  const keyBytes = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0))
  const rsa = await crypto.subtle.importKey(
    'spki',
    keyBytes,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['wrapKey']
  )
  const aes = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt'])
  const text = new TextEncoder()
  const wrapped = await crypto.subtle.wrapKey('raw', aes, rsa, {
    name: 'RSA-OAEP',
    label: text.encode('password-v2')
  })
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: text.encode('password-v2:' + kid) },
    aes,
    text.encode(password)
  )
  const pieces = [new Uint8Array(wrapped), iv, new Uint8Array(encrypted)]
  return {
    encryption_key_id: kid,
    password_encrypted: 'v2.' + pieces.map((bytes) => btoa(String.fromCharCode(...bytes))).join('.')
  }
}

/** 依据服务端返回的可用验证方式选择 2FA、通行密钥或密码。 */
async function verify(scope: AccountSecurityScope, context: Context) {
  const requirements = await request.get<Methods>({ url: '/api/verify/methods', params: { scope } })
  const options = requirements.methods
    .filter((method) => method.available)
    .map((method) => method.method)
  if (options.includes('passkey')) {
    if (!options.includes('2fa')) return passkeyProof(scope, context)
    const choice = await ElMessageBox.confirm('选择本次操作的验证方式', '安全验证', {
      confirmButtonText: 'Passkey',
      cancelButtonText: '双重验证码',
      distinguishCancelAndClose: true
    }).catch((reason) => {
      if (reason !== 'cancel') throw reason
      return '2fa'
    })
    if (choice !== '2fa') return passkeyProof(scope, context)
  }
  const twoFA = options.includes('2fa')
  if (!twoFA && !options.includes('password')) {
    ElMessage.warning('当前账号没有可用的密码、双重验证码或 Passkey 验证方式')
    throw new Error('缺少可用验证方式')
  }
  const { value } = await ElMessageBox.prompt(
    twoFA ? '请输入双重验证码' : '请输入当前账号的登录密码',
    '安全验证',
    { inputType: 'password', inputPattern: /.+/, inputErrorMessage: '请输入验证信息' }
  )
  if (!twoFA && !requirements.password_encryption_enabled)
    return requestPasswordSecurityProof(scope, value, context)
  const params = twoFA
    ? { method: '2fa', code: value.trim() }
    : { method: 'password', ...(await encryptedPassword(value)) }
  return request.post<SecurityProof>({ url: '/api/verify', params: { ...params, scope, context } })
}

/** 返回一次性验证请求头，禁止跨操作复用。 */
export async function proofHeaders(scope: AccountSecurityScope, context: Context) {
  const proof = await verify(scope, context)
  return { 'X-Security-Proof': proof.proof_token }
}
